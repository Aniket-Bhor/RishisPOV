import { get, ref, set } from 'firebase/database';
import { db } from '../firebase';
import {
  sampleSeedContent,
  type ContentData,
  type SeedMediaItem,
  type SeedVideoItem,
  type SeedWorkBlock,
} from '../seed';
import { isValidHttpsUrl } from './contentLoader';
import {
  BODY_FONTS,
  DEFAULT_THEME,
  getContrastRatio,
  HEADING_FONTS,
  HERO_FONTS,
  isValidHexColor,
  sanitizeTheme,
  THEME_BLOCK_LABELS,
  THEME_PRESETS,
  type ThemeBlockKey,
  type ThemeSettings,
} from '../theme';

const CLOUDINARY_CLOUD_NAME = 'krovewme';
const CLOUDINARY_UPLOAD_PRESET = 'vsjwtenv';
const ADMIN_SESSION_KEY = 'rishi_admin_authed';
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm']);
const ALLOWED_VIDEO_EXTS = /\.(mp4|mov|webm)$/i;

interface AdminRecord {
  username: string;
  salt: string;
  hash: string;
}

type MainNav = 'photos' | 'videos' | 'theme' | 'account';
type SubSection =
  | 'introPhotos'
  | 'photoWall'
  | 'photography'
  | 'beforeAfter'
  | 'about'
  | 'workBlocks'
  | 'videos'
  | 'reels';

const NAV_SUBSECTIONS: Record<
  Exclude<MainNav, 'theme' | 'account'>,
  Array<{ id: SubSection; label: string; hint: string }>
> = {
  photos: [
    { id: 'introPhotos', label: 'Opening Photos', hint: 'Photos that flash during the opening animation.' },
    { id: 'photoWall', label: 'Home Photo Grid', hint: 'Full-width photo wall on the home page.' },
    { id: 'photography', label: 'Photo Gallery', hint: 'Filterable photos on the Photography page.' },
    { id: 'beforeAfter', label: 'Before & After', hint: 'Raw and edited pair on the Editing page.' },
    { id: 'about', label: 'About Photo', hint: 'Portrait shown in the About section.' },
  ],
  videos: [
    { id: 'workBlocks', label: 'Home Highlights', hint: 'Featured cards stacked on the home page.' },
    { id: 'videos', label: 'Full Videos', hint: 'Long-form YouTube or Vimeo films.' },
    { id: 'reels', label: 'Short Reels', hint: 'Vertical 9:16 videos on the Videos page.' },
  ],
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

async function hashPasswordPbkdf2(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(saltHex), iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return toHex(new Uint8Array(bits));
}

function isVideoPlatformUrl(url: string): boolean {
  if (!isValidHttpsUrl(url)) return false;
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    return (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be' ||
      host === 'vimeo.com' ||
      host === 'player.vimeo.com'
    );
  } catch {
    return false;
  }
}

function isAcceptedVideoFile(file: File): boolean {
  return ALLOWED_VIDEO_TYPES.has(file.type) || ALLOWED_VIDEO_EXTS.test(file.name);
}

function optimizeCloudinaryVideoUrl(url: string): string {
  return url.replace('/video/upload/', '/video/upload/q_auto,f_auto/');
}

function generateCloudinaryVideoThumbnail(videoUrl: string): string {
  const withoutTransform = videoUrl.replace('/video/upload/q_auto,f_auto/', '/video/upload/');
  return withoutTransform
    .replace('/video/upload/', '/video/upload/so_1,f_jpg,q_auto/')
    .replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg');
}

function uploadVideoToCloudinary(
  file: File,
  onProgress: (pct: number) => void
): Promise<{ videoUrl: string; thumbnailUrl: string }> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('file', file);
    form.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error('Video upload failed'));
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText) as { secure_url?: string };
        if (!isValidHttpsUrl(data.secure_url)) {
          reject(new Error('Invalid video URL returned'));
          return;
        }
        const videoUrl = optimizeCloudinaryVideoUrl(data.secure_url);
        const thumbnailUrl = generateCloudinaryVideoThumbnail(data.secure_url);
        resolve({ videoUrl, thumbnailUrl });
      } catch {
        reject(new Error('Invalid upload response'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.send(form);
  });
}

async function uploadToCloudinary(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: 'POST', body: form }
  );
  if (!res.ok) throw new Error('Upload failed');
  const data = (await res.json()) as { secure_url?: string };
  if (!isValidHttpsUrl(data.secure_url)) throw new Error('Invalid image URL returned');
  return data.secure_url;
}

function normalizeContent(raw: Partial<ContentData> | null): ContentData {
  return {
    introPhotos: Array.isArray(raw?.introPhotos) ? raw!.introPhotos : [],
    photoWall: Array.isArray(raw?.photoWall) ? raw!.photoWall : [],
    workBlocks: Array.isArray(raw?.workBlocks) ? raw!.workBlocks : [],
    photography: Array.isArray(raw?.photography) ? raw!.photography : [],
    videos: Array.isArray(raw?.videos) ? raw!.videos : [],
    reels: Array.isArray(raw?.reels) ? raw!.reels : [],
    beforeAfter: {
      beforeImage: raw?.beforeAfter?.beforeImage || '',
      afterImage: raw?.beforeAfter?.afterImage || '',
      hidden: Boolean(raw?.beforeAfter?.hidden),
    },
    about: {
      portraitImage: raw?.about?.portraitImage || '',
      hidden: Boolean(raw?.about?.hidden),
    },
  };
}

export async function initAdminPage(): Promise<void> {
  const root = document.getElementById('admin-root');
  if (!root || root.dataset.bound === 'true') return;
  root.dataset.bound = 'true';

  const authWrap = document.getElementById('admin-auth-wrap')!;
  const setupBox = document.getElementById('admin-setup-box')!;
  const loginBox = document.getElementById('admin-login-box')!;
  const managerBox = document.getElementById('admin-manager-box')!;
  const authMsg = document.getElementById('admin-auth-msg')!;

  const sectionTitle = document.getElementById('admin-section-title')!;
  const sectionHint = document.getElementById('admin-section-hint')!;
  const subtabsEl = document.getElementById('admin-subtabs')!;
  const editorHost = document.getElementById('admin-editor-host')!;
  const bodyEl = document.getElementById('admin-section-body')!;
  const saveStatus = document.getElementById('admin-save-status')!;

  let activeNav: MainNav = 'photos';
  let activeSub: SubSection = 'introPhotos';
  let editingIndex: number | null = null;
  let contentDirty = false;
  let themeDirty = false;
  let activeUploads = 0;

  let state: ContentData = normalizeContent(null);
  let themeState: ThemeSettings = sanitizeTheme(DEFAULT_THEME);
  let adminRecord: AdminRecord | null = null;

  const saveBtn = document.getElementById('admin-save-btn') as HTMLButtonElement;

  const updateSaveBtnLock = () => {
    if (saveBtn) {
      saveBtn.disabled = activeUploads > 0;
    }
  };

  const setSaveStatus = (mode: 'clean' | 'dirty' | 'saved' | 'error', text?: string) => {
    saveStatus.classList.remove('is-dirty', 'is-saved', 'is-error');
    if (mode === 'dirty') {
      saveStatus.classList.add('is-dirty');
      saveStatus.textContent = text || 'Unsaved changes';
    } else if (mode === 'saved') {
      saveStatus.classList.add('is-saved');
      saveStatus.textContent = text || 'Saved';
    } else if (mode === 'error') {
      saveStatus.classList.add('is-error');
      saveStatus.textContent = text || 'Could not save';
    } else {
      saveStatus.textContent = text || 'All changes saved';
    }
  };

  const markDirty = () => {
    if (activeNav === 'theme') themeDirty = true;
    else contentDirty = true;
    setSaveStatus('dirty', 'Unsaved changes');
  };

  const clearEl = (el: Element) => {
    while (el.firstChild) el.removeChild(el.firstChild);
  };

  const makeBtn = (label: string, cls: string, onClick: () => void): HTMLButtonElement => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = cls;
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  };

  const makeField = (labelText: string, inputEl: HTMLElement): HTMLElement => {
    const wrap = document.createElement('div');
    wrap.className = 'adm-field';
    const label = document.createElement('label');
    label.className = 'adm-label';
    label.textContent = labelText;
    wrap.appendChild(label);
    wrap.appendChild(inputEl);
    return wrap;
  };

  const makeImageField = (
    labelText: string,
    currentUrl: string,
    onChange: (url: string) => void
  ): HTMLElement => {
    const wrap = document.createElement('div');
    wrap.className = 'adm-field';

    const label = document.createElement('label');
    label.className = 'adm-label';
    label.textContent = labelText;
    wrap.appendChild(label);

    const preview = document.createElement('img');
    preview.className = 'adm-preview-img';
    preview.alt = '';
    if (isValidHttpsUrl(currentUrl)) preview.src = currentUrl;
    else preview.classList.add('hidden');
    wrap.appendChild(preview);

    const row = document.createElement('div');
    row.className = 'adm-row';

    const input = document.createElement('input');
    input.type = 'url';
    input.className = 'adm-input';
    input.placeholder = 'Paste image link (https://...)';
    input.value = isValidHttpsUrl(currentUrl) ? currentUrl : '';
    input.addEventListener('input', () => {
      const val = input.value.trim();
      if (!val || isValidHttpsUrl(val)) {
        onChange(val);
        markDirty();
        if (isValidHttpsUrl(val)) {
          preview.src = val;
          preview.classList.remove('hidden');
        } else {
          preview.removeAttribute('src');
          preview.classList.add('hidden');
        }
      }
    });

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.className = 'hidden';

    const uploadBtn = makeBtn('Upload Photo', 'adm-btn', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      uploadBtn.disabled = true;
      uploadBtn.textContent = 'Uploading...';
      try {
        const url = await uploadToCloudinary(file);
        input.value = url;
        onChange(url);
        markDirty();
        preview.src = url;
        preview.classList.remove('hidden');
      } catch (e) {
        setSaveStatus('error', (e as Error).message || 'Upload failed');
      } finally {
        uploadBtn.disabled = false;
        uploadBtn.textContent = 'Upload Photo';
        fileInput.value = '';
      }
    });

    row.appendChild(input);
    row.appendChild(uploadBtn);
    row.appendChild(fileInput);
    wrap.appendChild(row);
    return wrap;
  };

  const makeVideoSourceField = (
    currentVideoUrl: string,
    onVideoChange: (url: string) => void,
    onAutoThumb: (thumbUrl: string) => void
  ): HTMLElement => {
    const wrap = document.createElement('div');
    wrap.className = 'adm-field';

    const label = document.createElement('label');
    label.className = 'adm-label';
    label.textContent = 'Video Source';
    wrap.appendChild(label);

    const isDirectUpload =
      isValidHttpsUrl(currentVideoUrl) && !isVideoPlatformUrl(currentVideoUrl);
    let mode: 'link' | 'upload' = isDirectUpload ? 'upload' : 'link';

    const modeTabs = document.createElement('div');
    modeTabs.className = 'adm-mode-tabs';

    const linkArea = document.createElement('div');
    const uploadArea = document.createElement('div');
    uploadArea.className = 'adm-field';

    const linkBtn = makeBtn('Paste Link', 'adm-subtab', () => {
      mode = 'link';
      syncMode();
    });
    const uploadTabBtn = makeBtn('Upload Video', 'adm-subtab', () => {
      mode = 'upload';
      syncMode();
    });
    modeTabs.appendChild(linkBtn);
    modeTabs.appendChild(uploadTabBtn);
    wrap.appendChild(modeTabs);

    const urlInput = document.createElement('input');
    urlInput.type = 'url';
    urlInput.className = 'adm-input';
    urlInput.placeholder = 'https://youtube.com/... or https://vimeo.com/...';
    urlInput.value = isValidHttpsUrl(currentVideoUrl) ? currentVideoUrl : '';
    urlInput.addEventListener('input', () => {
      const v = urlInput.value.trim();
      if (!v || isValidHttpsUrl(v)) {
        onVideoChange(v);
        markDirty();
      }
    });
    linkArea.appendChild(urlInput);

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.mp4,.mov,.webm,video/mp4,video/quicktime,video/webm';
    fileInput.className = 'hidden';

    const chooseBtn = makeBtn('Choose Video (MP4, MOV, WebM · Max 100 MB)', 'adm-btn', () =>
      fileInput.click()
    );
    const errMsg = document.createElement('div');
    errMsg.className = 'adm-banner adm-banner-err hidden';

    const progressWrap = document.createElement('div');
    progressWrap.className = 'adm-progress-wrap hidden';
    const progressBar = document.createElement('div');
    progressBar.className = 'adm-progress-bar';
    progressWrap.appendChild(progressBar);

    const uploadedHint = document.createElement('div');
    uploadedHint.className = 'adm-hint';
    uploadedHint.textContent = isDirectUpload ? `Uploaded: ${currentVideoUrl}` : '';

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      errMsg.classList.add('hidden');

      if (!isAcceptedVideoFile(file)) {
        errMsg.textContent = 'Wrong file type. Please choose an MP4, MOV, or WebM video.';
        errMsg.classList.remove('hidden');
        fileInput.value = '';
        return;
      }
      if (file.size > MAX_VIDEO_BYTES) {
        errMsg.textContent = 'File is over 100 MB. Please choose a smaller video.';
        errMsg.classList.remove('hidden');
        fileInput.value = '';
        return;
      }

      activeUploads++;
      updateSaveBtnLock();
      setSaveStatus('dirty', 'Uploading video...');
      chooseBtn.disabled = true;
      chooseBtn.textContent = 'Uploading...';
      progressWrap.classList.remove('hidden');
      progressBar.style.width = '0%';

      try {
        const { videoUrl, thumbnailUrl } = await uploadVideoToCloudinary(file, (pct) => {
          progressBar.style.width = `${pct}%`;
        });
        urlInput.value = videoUrl;
        uploadedHint.textContent = `Uploaded: ${videoUrl}`;
        onVideoChange(videoUrl);
        onAutoThumb(thumbnailUrl);
        markDirty();
      } catch (e) {
        errMsg.textContent = (e as Error).message || 'Upload failed.';
        errMsg.classList.remove('hidden');
      } finally {
        activeUploads = Math.max(0, activeUploads - 1);
        updateSaveBtnLock();
        chooseBtn.disabled = false;
        chooseBtn.textContent = 'Choose Video (MP4, MOV, WebM · Max 100 MB)';
        progressWrap.classList.add('hidden');
        fileInput.value = '';
      }
    });

    uploadArea.appendChild(chooseBtn);
    uploadArea.appendChild(fileInput);
    uploadArea.appendChild(progressWrap);
    uploadArea.appendChild(errMsg);
    uploadArea.appendChild(uploadedHint);

    const syncMode = () => {
      linkBtn.classList.toggle('active', mode === 'link');
      uploadTabBtn.classList.toggle('active', mode === 'upload');
      linkArea.classList.toggle('hidden', mode !== 'link');
      uploadArea.classList.toggle('hidden', mode !== 'upload');
    };
    syncMode();

    wrap.appendChild(linkArea);
    wrap.appendChild(uploadArea);
    return wrap;
  };

  const renderThumbnailGrid = <T extends { hidden?: boolean }>(
    items: T[],
    getThumb: (item: T) => string,
    getTitle: (item: T, idx: number) => string,
    onAdd: () => void,
    renderEditor: (item: T, idx: number) => HTMLElement
  ) => {
    clearEl(editorHost);

    if (editingIndex !== null && items[editingIndex]) {
      const panel = document.createElement('div');
      panel.className = 'adm-editor-panel';
      const head = document.createElement('div');
      head.className = 'adm-editor-head';
      const h = document.createElement('h3');
      h.className = 'adm-editor-title';
      h.textContent = `Editing: ${getTitle(items[editingIndex], editingIndex)}`;
      head.appendChild(h);
      head.appendChild(
        makeBtn('Done', 'adm-btn adm-btn-sm adm-btn-primary', () => {
          editingIndex = null;
          renderSection();
        })
      );
      panel.appendChild(head);
      panel.appendChild(renderEditor(items[editingIndex], editingIndex));
      editorHost.appendChild(panel);
    }

    const addBar = document.createElement('div');
    addBar.style.marginBottom = '1rem';
    addBar.appendChild(makeBtn('+ Add New', 'adm-btn adm-btn-primary', onAdd));
    bodyEl.appendChild(addBar);

    const grid = document.createElement('div');
    grid.className = 'adm-thumb-grid';

    items.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = `adm-thumb-card${item.hidden ? ' is-hidden' : ''}`;

      const media = document.createElement('div');
      media.className = 'adm-thumb-media';
      const thumbUrl = getThumb(item);
      if (isValidHttpsUrl(thumbUrl)) {
        const img = document.createElement('img');
        img.src = thumbUrl;
        img.alt = '';
        img.loading = 'lazy';
        media.appendChild(img);
      }
      if (item.hidden) {
        const badge = document.createElement('span');
        badge.className = 'adm-thumb-badge';
        badge.textContent = 'Hidden';
        media.appendChild(badge);
      }
      card.appendChild(media);

      const body = document.createElement('div');
      body.className = 'adm-thumb-body';
      const title = document.createElement('p');
      title.className = 'adm-thumb-title';
      title.textContent = getTitle(item, idx);
      body.appendChild(title);

      const actions = document.createElement('div');
      actions.className = 'adm-thumb-actions';
      actions.appendChild(
        makeBtn('Edit', 'adm-btn adm-btn-sm', () => {
          editingIndex = idx;
          renderSection();
          editorHost.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        })
      );
      actions.appendChild(
        makeBtn(item.hidden ? 'Show' : 'Hide', 'adm-btn adm-btn-sm', () => {
          item.hidden = !item.hidden;
          markDirty();
          renderSection();
        })
      );
      actions.appendChild(
        makeBtn('←', 'adm-btn adm-btn-sm', () => {
          if (idx === 0) return;
          const [moved] = items.splice(idx, 1);
          items.splice(idx - 1, 0, moved);
          if (editingIndex === idx) editingIndex = idx - 1;
          markDirty();
          renderSection();
        })
      );
      actions.appendChild(
        makeBtn('→', 'adm-btn adm-btn-sm', () => {
          if (idx === items.length - 1) return;
          const [moved] = items.splice(idx, 1);
          items.splice(idx + 1, 0, moved);
          if (editingIndex === idx) editingIndex = idx + 1;
          markDirty();
          renderSection();
        })
      );
      actions.appendChild(
        makeBtn('Delete', 'adm-btn adm-btn-sm adm-btn-danger', () => {
          if (!window.confirm('Delete this item?')) return;
          items.splice(idx, 1);
          editingIndex = null;
          markDirty();
          renderSection();
        })
      );

      body.appendChild(actions);
      card.appendChild(body);
      grid.appendChild(card);
    });

    bodyEl.appendChild(grid);
  };

  const renderThemeSection = () => {
    clearEl(editorHost);
    sectionTitle.textContent = 'Site Theme';
    sectionHint.textContent = 'Choose a preset or customize colors and fonts for your public site.';

    // Presets + Live Site Preview
    const topPanel = document.createElement('div');
    topPanel.className = 'adm-panel';

    const presetsTitle = document.createElement('div');
    presetsTitle.className = 'adm-label';
    presetsTitle.style.marginBottom = '0.75rem';
    presetsTitle.textContent = 'Quick Presets';
    topPanel.appendChild(presetsTitle);

    const presetsGrid = document.createElement('div');
    presetsGrid.className = 'adm-presets-grid';
    Object.keys(THEME_PRESETS).forEach((name) => {
      presetsGrid.appendChild(
        makeBtn(name, 'adm-btn', () => {
          themeState = sanitizeTheme(JSON.parse(JSON.stringify(THEME_PRESETS[name])));
          markDirty();
          renderSection();
        })
      );
    });
    presetsGrid.appendChild(
      makeBtn('Reset to Default', 'adm-btn adm-btn-danger', async () => {
        if (!window.confirm('Reset all site colors and fonts to default?')) return;
        themeState = sanitizeTheme(DEFAULT_THEME);
        try {
          await set(ref(db, 'theme'), themeState);
          themeDirty = false;
          setSaveStatus('saved', 'Saved');
          renderSection();
        } catch (e) {
          setSaveStatus('error', (e as Error).message || 'Reset failed');
        }
      })
    );
    topPanel.appendChild(presetsGrid);

    // Live Site Preview Box (uses site theme colors, isolated from admin UI)
    const previewLabel = document.createElement('div');
    previewLabel.className = 'adm-label';
    previewLabel.style.margin = '1.25rem 0 0.5rem';
    previewLabel.textContent = 'Live Site Preview';
    topPanel.appendChild(previewLabel);

    const preview = document.createElement('div');
    preview.className = 'adm-site-preview';

    const heroBand = document.createElement('div');
    heroBand.className = 'adm-preview-band';
    heroBand.style.backgroundColor = themeState.blocks.hero.bg;
    heroBand.style.color = themeState.blocks.hero.text;
    const heroTitle = document.createElement('div');
    heroTitle.textContent = 'PORTFOLIO';
    heroTitle.style.fontFamily = `'${themeState.fonts.hero}', sans-serif`;
    heroTitle.style.fontSize = '2.25rem';
    heroTitle.style.letterSpacing = '0.08em';
    heroBand.appendChild(heroTitle);

    const workBand = document.createElement('div');
    workBand.className = 'adm-preview-band';
    workBand.style.backgroundColor = themeState.blocks.showreel.bg;
    workBand.style.color = themeState.blocks.showreel.text;
    const workTitle = document.createElement('div');
    workTitle.textContent = 'SHOWREEL';
    workTitle.style.fontFamily = `'${themeState.fonts.headings}', sans-serif`;
    workTitle.style.fontSize = '1.4rem';
    workTitle.style.color = themeState.blocks.showreel.accent;
    const workSub = document.createElement('div');
    workSub.textContent = 'Sample body text in your selected font.';
    workSub.style.fontFamily = `'${themeState.fonts.body}', sans-serif`;
    workSub.style.fontSize = '0.9rem';
    workBand.appendChild(workTitle);
    workBand.appendChild(workSub);

    const footerBand = document.createElement('div');
    footerBand.className = 'adm-preview-band';
    footerBand.style.backgroundColor = themeState.blocks.footer.bg;
    footerBand.style.color = themeState.blocks.footer.text;
    footerBand.textContent = "LET'S MAKE SOMETHING.";
    footerBand.style.fontFamily = `'${themeState.fonts.headings}', sans-serif`;
    footerBand.style.fontSize = '1.2rem';

    preview.appendChild(heroBand);
    preview.appendChild(workBand);
    preview.appendChild(footerBand);
    topPanel.appendChild(preview);
    bodyEl.appendChild(topPanel);

    // Collapsible Advanced: Fonts
    const fontsDetails = document.createElement('details');
    fontsDetails.className = 'adm-details';
    const fontsSummary = document.createElement('summary');
    fontsSummary.textContent = 'Advanced: Fonts';
    fontsDetails.appendChild(fontsSummary);

    const fontsBody = document.createElement('div');
    fontsBody.className = 'adm-details-body';

    const makeFontSelect = (
      label: string,
      opts: readonly string[],
      val: string,
      onChange: (v: string) => void
    ) => {
      const select = document.createElement('select');
      select.className = 'adm-select';
      opts.forEach((f) => {
        const o = document.createElement('option');
        o.value = f;
        o.textContent = f;
        if (f === val) o.selected = true;
        select.appendChild(o);
      });
      select.addEventListener('change', () => {
        onChange(select.value);
        markDirty();
        renderSection();
      });
      return makeField(label, select);
    };

    fontsBody.appendChild(
      makeFontSelect('Hero Title Font', HERO_FONTS, themeState.fonts.hero, (v) => {
        themeState.fonts.hero = v;
      })
    );
    fontsBody.appendChild(
      makeFontSelect('Section Headings Font', HEADING_FONTS, themeState.fonts.headings, (v) => {
        themeState.fonts.headings = v;
      })
    );
    fontsBody.appendChild(
      makeFontSelect('Body & Labels Font', BODY_FONTS, themeState.fonts.body, (v) => {
        themeState.fonts.body = v;
      })
    );
    fontsDetails.appendChild(fontsBody);
    bodyEl.appendChild(fontsDetails);

    // Collapsible Advanced: Colors per Block
    const colorsDetails = document.createElement('details');
    colorsDetails.className = 'adm-details';
    const colorsSummary = document.createElement('summary');
    colorsSummary.textContent = 'Advanced: Section Colors';
    colorsDetails.appendChild(colorsSummary);

    const colorsBody = document.createElement('div');
    colorsBody.className = 'adm-details-body';

    (Object.keys(THEME_BLOCK_LABELS) as ThemeBlockKey[]).forEach((key) => {
      const block = themeState.blocks[key];
      const box = document.createElement('div');
      box.className = 'adm-panel';
      box.style.marginBottom = '0';

      const h = document.createElement('div');
      h.className = 'adm-label';
      h.style.marginBottom = '0.75rem';
      h.textContent = THEME_BLOCK_LABELS[key];
      box.appendChild(h);

      const warnEl = document.createElement('div');
      warnEl.className = 'adm-warn hidden';

      const updateWarn = () => {
        const ratio = getContrastRatio(block.text, block.bg);
        if (ratio < 4.5) {
          warnEl.textContent = `Low contrast (${ratio.toFixed(1)}:1) — text may be hard to read.`;
          warnEl.classList.remove('hidden');
        } else {
          warnEl.classList.add('hidden');
        }
      };

      const makeColorRow = (label: string, prop: 'bg' | 'text' | 'accent') => {
        const row = document.createElement('div');
        row.className = 'adm-row';
        const picker = document.createElement('input');
        picker.type = 'color';
        picker.className = 'adm-color-picker';
        picker.value = block[prop];

        const hex = document.createElement('input');
        hex.type = 'text';
        hex.className = 'adm-input';
        hex.maxLength = 7;
        hex.value = block[prop];

        picker.addEventListener('input', () => {
          const v = picker.value.toUpperCase();
          block[prop] = v;
          hex.value = v;
          markDirty();
          updateWarn();
        });
        hex.addEventListener('input', () => {
          const v = hex.value.trim().toUpperCase();
          if (isValidHexColor(v)) {
            block[prop] = v;
            picker.value = v;
            markDirty();
            updateWarn();
          }
        });
        row.appendChild(picker);
        row.appendChild(hex);
        return makeField(label, row);
      };

      box.appendChild(makeColorRow('Background', 'bg'));
      box.appendChild(makeColorRow('Text', 'text'));
      box.appendChild(makeColorRow('Highlight', 'accent'));
      updateWarn();
      box.appendChild(warnEl);
      colorsBody.appendChild(box);
    });

    colorsDetails.appendChild(colorsBody);
    bodyEl.appendChild(colorsDetails);
  };

  const renderAccountSection = () => {
    clearEl(editorHost);
    sectionTitle.textContent = 'Admin Account';
    sectionHint.textContent = 'Change your admin username or password.';

    const panel = document.createElement('div');
    panel.className = 'adm-panel';
    panel.style.maxWidth = '28rem';

    const statusMsg = document.createElement('div');
    statusMsg.className = 'adm-banner hidden';
    panel.appendChild(statusMsg);

    const form = document.createElement('form');
    form.className = 'adm-form';

    const currentPwIn = document.createElement('input');
    currentPwIn.type = 'password';
    currentPwIn.className = 'adm-input';
    currentPwIn.required = true;

    const newUserIn = document.createElement('input');
    newUserIn.type = 'text';
    newUserIn.className = 'adm-input';
    newUserIn.required = true;
    newUserIn.value = adminRecord?.username || '';

    const newPwIn = document.createElement('input');
    newPwIn.type = 'password';
    newPwIn.className = 'adm-input';
    newPwIn.placeholder = 'Leave blank to keep current password';

    const confirmPwIn = document.createElement('input');
    confirmPwIn.type = 'password';
    confirmPwIn.className = 'adm-input';
    confirmPwIn.placeholder = 'Confirm new password';

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'adm-btn adm-btn-primary';
    submitBtn.textContent = 'Update Login';

    form.appendChild(makeField('Current Password', currentPwIn));
    form.appendChild(makeField('New Username', newUserIn));
    form.appendChild(makeField('New Password (min 6 characters)', newPwIn));
    form.appendChild(makeField('Confirm New Password', confirmPwIn));
    form.appendChild(submitBtn);

    const showAccountMsg = (text: string, isError: boolean) => {
      statusMsg.textContent = text;
      statusMsg.classList.remove('hidden', 'adm-banner-err');
      if (isError) {
        statusMsg.classList.add('adm-banner-err');
        statusMsg.style.background = '';
        statusMsg.style.color = '';
        statusMsg.style.border = '';
      } else {
        statusMsg.style.background = '#ECFDF5';
        statusMsg.style.color = '#065F46';
        statusMsg.style.border = '1px solid #A7F3D0';
      }
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!adminRecord) return;

      const currentPw = currentPwIn.value;
      const newUsername = newUserIn.value.trim();
      const newPw = newPwIn.value;
      const confirmPw = confirmPwIn.value;

      if (!newUsername) {
        showAccountMsg('Username cannot be empty.', true);
        return;
      }

      const currentHash = await hashPasswordPbkdf2(currentPw, adminRecord.salt);
      if (currentHash !== adminRecord.hash) {
        showAccountMsg('Current password is incorrect.', true);
        return;
      }

      if (newPw) {
        if (newPw.length < 6) {
          showAccountMsg('New password must be at least 6 characters.', true);
          return;
        }
        if (newPw !== confirmPw) {
          showAccountMsg('New passwords do not match.', true);
          return;
        }
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Updating...';
      try {
        const salt = generateSaltHex();
        const hash = await hashPasswordPbkdf2(newPw || currentPw, salt);
        const updated: AdminRecord = { username: newUsername, salt, hash };
        await set(ref(db, 'admin'), updated);
        adminRecord = updated;
        currentPwIn.value = '';
        newPwIn.value = '';
        confirmPwIn.value = '';
        showAccountMsg('Admin username and password updated.', false);
      } catch (err) {
        showAccountMsg((err as Error).message || 'Could not update login.', true);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Update Login';
      }
    });

    panel.appendChild(form);
    bodyEl.appendChild(panel);
  };

  const renderSection = () => {
    clearEl(subtabsEl);
    clearEl(editorHost);
    clearEl(bodyEl);

    document.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nav === activeNav);
    });

    if (activeNav === 'theme') {
      renderThemeSection();
      return;
    }

    if (activeNav === 'account') {
      renderAccountSection();
      return;
    }

    const subs = NAV_SUBSECTIONS[activeNav];
    if (!subs.some((s) => s.id === activeSub)) {
      activeSub = subs[0].id;
      editingIndex = null;
    }

    const currentMeta = subs.find((s) => s.id === activeSub)!;
    sectionTitle.textContent = currentMeta.label;
    sectionHint.textContent = currentMeta.hint;

    subs.forEach((s) => {
      subtabsEl.appendChild(
        makeBtn(s.label, `adm-subtab${s.id === activeSub ? ' active' : ''}`, () => {
          activeSub = s.id;
          editingIndex = null;
          renderSection();
        })
      );
    });

    if (activeSub === 'introPhotos' || activeSub === 'photoWall') {
      const list = state[activeSub];
      renderThumbnailGrid(
        list,
        (item) => item.image,
        (_, idx) => `Photo ${idx + 1}`,
        () => {
          list.push({ id: `${activeSub}-${Date.now()}`, image: '', hidden: false });
          editingIndex = list.length - 1;
          markDirty();
          renderSection();
        },
        (item) =>
          makeImageField('Photo', item.image, (url) => {
            item.image = url;
          })
      );
      return;
    }

    if (activeSub === 'photography') {
      const list = state.photography;
      renderThumbnailGrid(
        list,
        (item) => item.image,
        (item, idx) => item.title || `Photo ${idx + 1}`,
        () => {
          list.push({
            id: `photo-${Date.now()}`,
            title: 'New Photo',
            category: 'Wedding',
            aspectClass: 'aspect-4-5',
            image: '',
            hidden: false,
          });
          editingIndex = list.length - 1;
          markDirty();
          renderSection();
        },
        (item: SeedMediaItem) => {
          const wrap = document.createElement('div');
          wrap.className = 'adm-form';
          const titleIn = document.createElement('input');
          titleIn.className = 'adm-input';
          titleIn.value = item.title || '';
          titleIn.addEventListener('input', () => {
            item.title = titleIn.value;
            markDirty();
          });

          const catSelect = document.createElement('select');
          catSelect.className = 'adm-select';
          ['Wedding', 'Portrait', 'Events'].forEach((c) => {
            const o = document.createElement('option');
            o.value = c;
            o.textContent = c;
            if (c === item.category) o.selected = true;
            catSelect.appendChild(o);
          });
          catSelect.addEventListener('change', () => {
            item.category = catSelect.value;
            markDirty();
          });

          wrap.appendChild(makeField('Title', titleIn));
          wrap.appendChild(makeField('Category', catSelect));
          wrap.appendChild(
            makeImageField('Photo', item.image, (url) => {
              item.image = url;
            })
          );
          return wrap;
        }
      );
      return;
    }

    if (activeSub === 'beforeAfter') {
      const panel = document.createElement('div');
      panel.className = 'adm-panel adm-form';
      panel.appendChild(
        makeBtn(state.beforeAfter.hidden ? 'Show Section' : 'Hide Section', 'adm-btn', () => {
          state.beforeAfter.hidden = !state.beforeAfter.hidden;
          markDirty();
          renderSection();
        })
      );
      panel.appendChild(
        makeImageField('Before Photo (Raw)', state.beforeAfter.beforeImage, (url) => {
          state.beforeAfter.beforeImage = url;
        })
      );
      panel.appendChild(
        makeImageField('After Photo (Edited)', state.beforeAfter.afterImage, (url) => {
          state.beforeAfter.afterImage = url;
        })
      );
      bodyEl.appendChild(panel);
      return;
    }

    if (activeSub === 'about') {
      const panel = document.createElement('div');
      panel.className = 'adm-panel adm-form';
      panel.appendChild(
        makeBtn(state.about.hidden ? 'Show Portrait' : 'Hide Portrait', 'adm-btn', () => {
          state.about.hidden = !state.about.hidden;
          markDirty();
          renderSection();
        })
      );
      panel.appendChild(
        makeImageField('About Portrait', state.about.portraitImage, (url) => {
          state.about.portraitImage = url;
        })
      );
      bodyEl.appendChild(panel);
      return;
    }

    if (activeSub === 'videos' || activeSub === 'reels') {
      const list = state[activeSub];
      renderThumbnailGrid(
        list,
        (item) => item.thumbnail,
        (item, idx) => item.title || `Video ${idx + 1}`,
        () => {
          list.push({
            id: `${activeSub}-${Date.now()}`,
            title: 'New Video',
            category: '',
            duration: '',
            thumbnail: '',
            videoUrl: '',
            hidden: false,
          });
          editingIndex = list.length - 1;
          markDirty();
          renderSection();
        },
        (item: SeedVideoItem) => {
          const wrap = document.createElement('div');
          wrap.className = 'adm-form';
          const titleIn = document.createElement('input');
          titleIn.className = 'adm-input';
          titleIn.value = item.title || '';
          titleIn.addEventListener('input', () => {
            item.title = titleIn.value;
            markDirty();
          });

          const catIn = document.createElement('input');
          catIn.className = 'adm-input';
          catIn.value = item.category || '';
          catIn.addEventListener('input', () => {
            item.category = catIn.value;
            markDirty();
          });

          const thumbFieldHost = document.createElement('div');
          const renderThumbField = () => {
            clearEl(thumbFieldHost);
            thumbFieldHost.appendChild(
              makeImageField('Thumbnail (auto-generated or custom)', item.thumbnail || '', (url) => {
                item.thumbnail = url;
              })
            );
          };
          renderThumbField();

          wrap.appendChild(makeField('Title', titleIn));
          wrap.appendChild(makeField('Category', catIn));
          wrap.appendChild(
            makeVideoSourceField(
              item.videoUrl || '',
              (url) => {
                item.videoUrl = url;
              },
              (autoThumb) => {
                item.thumbnail = autoThumb;
                renderThumbField();
              }
            )
          );
          wrap.appendChild(thumbFieldHost);
          return wrap;
        }
      );
      return;
    }

    if (activeSub === 'workBlocks') {
      const list = state.workBlocks;
      renderThumbnailGrid(
        list,
        (b) => b.image,
        (b, idx) => b.cardTitle || b.title || `Highlight ${idx + 1}`,
        () => {
          list.push({
            id: `block-${Date.now()}`,
            title: 'NEW HIGHLIGHT',
            cardTitle: 'New Highlight',
            cardMeta: '',
            isVideo: true,
            isVertical: false,
            videoUrl: '',
            image: '',
            viewMoreLabel: 'VIEW MORE',
            viewMoreHref: '/videos',
            hidden: false,
          });
          editingIndex = list.length - 1;
          markDirty();
          renderSection();
        },
        (block: SeedWorkBlock) => {
          const wrap = document.createElement('div');
          wrap.className = 'adm-form';
          const titleIn = document.createElement('input');
          titleIn.className = 'adm-input';
          titleIn.value = block.title || '';
          titleIn.addEventListener('input', () => {
            block.title = titleIn.value;
            markDirty();
          });

          const cardTitleIn = document.createElement('input');
          cardTitleIn.className = 'adm-input';
          cardTitleIn.value = block.cardTitle || '';
          cardTitleIn.addEventListener('input', () => {
            block.cardTitle = cardTitleIn.value;
            markDirty();
          });

          const posterFieldHost = document.createElement('div');
          const renderPosterField = () => {
            clearEl(posterFieldHost);
            posterFieldHost.appendChild(
              makeImageField('Poster Image (auto-generated or custom)', block.image || '', (url) => {
                block.image = url;
              })
            );
          };
          renderPosterField();

          wrap.appendChild(makeField('Section Heading', titleIn));
          wrap.appendChild(makeField('Card Title', cardTitleIn));
          wrap.appendChild(
            makeVideoSourceField(
              block.videoUrl || '',
              (url) => {
                block.videoUrl = url;
                block.isVideo = Boolean(url);
              },
              (autoThumb) => {
                block.image = autoThumb;
                renderPosterField();
              }
            )
          );
          wrap.appendChild(posterFieldHost);
          return wrap;
        }
      );
    }
  };

  document.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeNav = btn.dataset.nav as MainNav;
      editingIndex = null;
      renderSection();
    });
  });

  const openManager = async () => {
    authWrap.classList.add('hidden');
    managerBox.classList.remove('hidden');
    try {
      const [contentSnap, themeSnap] = await Promise.all([
        get(ref(db, 'content')),
        get(ref(db, 'theme')),
      ]);
      state = normalizeContent(
        contentSnap.exists() ? (contentSnap.val() as Partial<ContentData>) : null
      );
      themeState = sanitizeTheme(themeSnap.exists() ? themeSnap.val() : DEFAULT_THEME);
    } catch {
      setSaveStatus('error', 'Could not load saved data');
    }
    setSaveStatus('clean', 'All changes saved');
    renderSection();
  };

  document.getElementById('admin-save-btn')?.addEventListener('click', async () => {
    try {
      if (contentDirty) {
        await set(ref(db, 'content'), state);
        contentDirty = false;
      }
      if (themeDirty || activeNav === 'theme') {
        const cleanTheme = sanitizeTheme(themeState);
        await set(ref(db, 'theme'), cleanTheme);
        themeState = cleanTheme;
        themeDirty = false;
      }
      setSaveStatus('saved', 'Saved');
    } catch (e) {
      setSaveStatus('error', (e as Error).message || 'Could not save');
    }
  });

  document.getElementById('admin-seed-btn')?.addEventListener('click', async () => {
    if (!window.confirm('Replace all current photos and videos with sample content?')) return;
    try {
      const cloned = JSON.parse(JSON.stringify(sampleSeedContent)) as ContentData;
      await set(ref(db, 'content'), cloned);
      state = cloned;
      contentDirty = false;
      editingIndex = null;
      setSaveStatus('saved', 'Saved');
      renderSection();
    } catch (e) {
      setSaveStatus('error', (e as Error).message || 'Could not load sample content');
    }
  });

  document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    managerBox.classList.add('hidden');
    authWrap.classList.remove('hidden');
    loginBox.classList.remove('hidden');
  });

  try {
    const adminSnap = await get(ref(db, 'admin'));
    if (adminSnap.exists()) adminRecord = adminSnap.val() as AdminRecord;
  } catch (e) {
    authMsg.textContent = (e as Error).message || 'Cannot connect to database.';
    authMsg.classList.remove('hidden');
    return;
  }

  if (!adminRecord) {
    setupBox.classList.remove('hidden');
    document.getElementById('admin-setup-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = (
        document.getElementById('setup-username') as HTMLInputElement
      ).value.trim();
      const password = (document.getElementById('setup-password') as HTMLInputElement).value;
      const confirm = (document.getElementById('setup-confirm') as HTMLInputElement).value;

      if (!username || password.length < 6) {
        authMsg.textContent = 'Enter a username and password (at least 6 characters).';
        authMsg.classList.remove('hidden');
        return;
      }
      if (password !== confirm) {
        authMsg.textContent = 'Passwords do not match.';
        authMsg.classList.remove('hidden');
        return;
      }

      const salt = generateSaltHex();
      const hash = await hashPasswordPbkdf2(password, salt);
      adminRecord = { username, salt, hash };
      await set(ref(db, 'admin'), adminRecord);
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      authMsg.classList.add('hidden');
      await openManager();
    });
    return;
  }

  if (sessionStorage.getItem(ADMIN_SESSION_KEY) === '1') {
    await openManager();
    return;
  }

  loginBox.classList.remove('hidden');
  document.getElementById('admin-login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = (document.getElementById('login-username') as HTMLInputElement).value.trim();
    const password = (document.getElementById('login-password') as HTMLInputElement).value;
    const computed = await hashPasswordPbkdf2(password, adminRecord!.salt);
    if (username === adminRecord!.username && computed === adminRecord!.hash) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      authMsg.classList.add('hidden');
      await openManager();
    } else {
      authMsg.textContent = 'Incorrect username or password.';
      authMsg.classList.remove('hidden');
    }
  });
}
