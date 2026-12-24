import { get, ref, set, update } from 'firebase/database';
import type { AdminSectionSlug } from '../adminConfig';
import { portfolioData } from '../data';
import { db } from '../firebase';
import {
  sampleSeedContent,
  type AboutDetailData,
  type ContentData,
  type FooterCellData,
  type NavLinkData,
  type SeedMediaItem,
  type SeedVideoItem,
  type SeedWorkBlock,
  type ServiceItemData,
} from '../seed';
import { isSafeHref, isValidHttpsUrl } from './contentLoader';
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

type PageSection = 'dashboard' | AdminSectionSlug;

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

function parseWhatsAppHref(href: string): { code: string; number: string } {
  const match = href.match(/(?:wa\.me\/|phone=)(\d+)/i);
  if (!match) return { code: '91', number: '' };
  const digits = match[1];
  if (digits.startsWith('91') && digits.length > 10) {
    return { code: '91', number: digits.slice(2) };
  }
  return { code: '91', number: digits };
}

function buildWhatsAppHref(rawCode: string, rawNumber: string): { href: string; valid: boolean } {
  const code = rawCode.replace(/\D/g, '');
  let num = rawNumber.replace(/\D/g, '').replace(/^0+/, '');
  if (!num) return { href: '', valid: false };

  const full =
    code && num.startsWith(code) && num.length - code.length >= 7 ? num : `${code}${num}`;

  const valid = full.length >= 8 && full.length <= 15 && !/^0+$/.test(full);
  return { href: valid ? `https://wa.me/${full}` : '', valid };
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
          reject(new Error('Invalid video link returned'));
          return;
        }
        resolve({
          videoUrl: optimizeCloudinaryVideoUrl(data.secure_url),
          thumbnailUrl: generateCloudinaryVideoThumbnail(data.secure_url),
        });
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
  if (!isValidHttpsUrl(data.secure_url)) throw new Error('Invalid image link returned');
  return data.secure_url;
}

function normalizeContent(raw: Partial<ContentData> | null): ContentData {
  const d = portfolioData;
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
      name: raw?.about?.name ?? d.homeAbout.name,
      role: raw?.about?.role ?? d.homeAbout.role,
      quote: raw?.about?.quote ?? d.homeAbout.quote,
      details: Array.isArray(raw?.about?.details)
        ? raw!.about!.details
        : JSON.parse(JSON.stringify(d.homeAbout.details)),
      pageHeading: raw?.about?.pageHeading ?? d.about.heading,
      pageSubheading: raw?.about?.pageSubheading ?? d.about.subheading,
      bio: raw?.about?.bio ?? d.about.bio,
      ctaLabel: raw?.about?.ctaLabel ?? d.about.ctaLabel,
      ctaHref: raw?.about?.ctaHref ?? d.about.ctaHref,
    },
    visibility: {
      intro: raw?.visibility?.intro ?? true,
      hero: raw?.visibility?.hero ?? true,
      photoWall: raw?.visibility?.photoWall ?? true,
      showreel: raw?.visibility?.showreel ?? true,
      videos: raw?.visibility?.videos ?? true,
      reels: raw?.visibility?.reels ?? true,
      beforeAfter: raw?.visibility?.beforeAfter ?? true,
      about: raw?.visibility?.about ?? true,
      services: raw?.visibility?.services ?? true,
      contact: raw?.visibility?.contact ?? true,
      footer: raw?.visibility?.footer ?? true,
      navbar: raw?.visibility?.navbar ?? true,
    },
    intro: {
      leftText: raw?.intro?.leftText ?? d.preloader.leftText,
      rightText: raw?.intro?.rightText ?? d.preloader.rightText,
      skipLabel: raw?.intro?.skipLabel ?? d.preloader.skipLabel,
    },
    hero: {
      heading: raw?.hero?.heading ?? d.hero.heading,
    },
    services: {
      heading: raw?.services?.heading ?? d.services.heading,
      subheading: raw?.services?.subheading ?? d.services.subheading,
      items: Array.isArray(raw?.services?.items)
        ? raw!.services!.items
        : JSON.parse(JSON.stringify(d.services.items)),
    },
    contact: {
      pageTitle: raw?.contact?.pageTitle ?? d.contact.pageTitle,
      heading: raw?.contact?.heading ?? d.contact.heading,
      subheading: raw?.contact?.subheading ?? d.contact.subheading,
      whatsappLabel: raw?.contact?.whatsappLabel ?? d.contact.whatsapp.label,
      whatsappHref: raw?.contact?.whatsappHref ?? d.contact.whatsapp.href,
      instagramLabel: raw?.contact?.instagramLabel ?? d.contact.instagram.label,
      instagramHref: raw?.contact?.instagramHref ?? d.contact.instagram.href,
    },
    footer: {
      heading: raw?.footer?.heading ?? d.footer.heading,
      copyright: raw?.footer?.copyright ?? d.footer.copyright,
      cells: Array.isArray(raw?.footer?.cells)
        ? raw!.footer!.cells
        : JSON.parse(JSON.stringify(d.footer.cells)),
    },
    navbar: {
      brandName: raw?.navbar?.brandName ?? d.brand.name,
      links: Array.isArray(raw?.navbar?.links)
        ? raw!.navbar!.links
        : JSON.parse(JSON.stringify(d.nav.links)),
    },
    pages: {
      photography: {
        pageTitle: raw?.pages?.photography?.pageTitle ?? d.photography.pageTitle,
        heading: raw?.pages?.photography?.heading ?? d.photography.heading,
        subheading: raw?.pages?.photography?.subheading ?? d.photography.subheading,
        filters: Array.isArray(raw?.pages?.photography?.filters)
          ? raw!.pages!.photography!.filters
          : [...d.photography.filters],
      },
      videos: {
        pageTitle: raw?.pages?.videos?.pageTitle ?? d.videos.pageTitle,
        heading: raw?.pages?.videos?.heading ?? d.videos.heading,
        subheading: raw?.pages?.videos?.subheading ?? d.videos.subheading,
        reelsHeading: raw?.pages?.videos?.reelsHeading ?? d.reels.heading,
        reelsSubheading: raw?.pages?.videos?.reelsSubheading ?? d.reels.subheading,
      },
      editing: {
        pageTitle: raw?.pages?.editing?.pageTitle ?? d.beforeAfter.pageTitle,
        heading: raw?.pages?.editing?.heading ?? d.beforeAfter.heading,
        subheading: raw?.pages?.editing?.subheading ?? d.beforeAfter.subheading,
        beforeLabel: raw?.pages?.editing?.beforeLabel ?? d.beforeAfter.beforeLabel,
        afterLabel: raw?.pages?.editing?.afterLabel ?? d.beforeAfter.afterLabel,
      },
    },
  };
}

export async function initAdminPage(): Promise<void> {
  const root = document.getElementById('admin-root');
  if (!root || root.dataset.bound === 'true') return;
  root.dataset.bound = 'true';

  const section = (root.dataset.adminSection || 'dashboard') as PageSection;

  const authWrap = document.getElementById('admin-auth-wrap')!;
  const setupBox = document.getElementById('admin-setup-box')!;
  const loginBox = document.getElementById('admin-login-box')!;
  const managerBox = document.getElementById('admin-manager-box')!;
  const authMsg = document.getElementById('admin-auth-msg')!;

  const subtabsEl = document.getElementById('admin-subtabs')!;
  const editorHost = document.getElementById('admin-editor-host')!;
  const bodyEl = document.getElementById('admin-section-body')!;
  const saveStatus = document.getElementById('admin-save-status') as HTMLElement | null;
  const saveBtn = document.getElementById('admin-save-btn') as HTMLButtonElement | null;

  let photoSub: 'photoWall' | 'photography' = 'photoWall';
  let editingIndex: number | null = null;
  let contentDirty = false;
  let themeDirty = false;
  let activeUploads = 0;

  let state: ContentData = normalizeContent(null);
  let themeState: ThemeSettings = sanitizeTheme(DEFAULT_THEME);
  let adminRecord: AdminRecord | null = null;

  // Mobile drawer
  const sidebar = document.getElementById('adm-sidebar');
  const backdrop = document.getElementById('adm-backdrop');
  const openMenuBtn = document.getElementById('adm-open-menu');
  const closeMenuBtn = document.getElementById('adm-close-menu');

  const setDrawerOpen = (open: boolean) => {
    sidebar?.classList.toggle('open', open);
    backdrop?.classList.toggle('open', open);
  };
  openMenuBtn?.addEventListener('click', () => setDrawerOpen(true));
  closeMenuBtn?.addEventListener('click', () => setDrawerOpen(false));
  backdrop?.addEventListener('click', () => setDrawerOpen(false));

  // Warn before leaving page with unsaved changes
  window.addEventListener('beforeunload', (e) => {
    if (contentDirty || themeDirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  document.addEventListener('click', (e) => {
    if (!contentDirty && !themeDirty) return;
    const target = e.target as HTMLElement | null;
    const link = target?.closest<HTMLAnchorElement>('a[href]');
    if (!link) return;
    if (!window.confirm('You have unsaved changes. Leave this page without saving?')) {
      e.preventDefault();
    }
  });

  const updateSaveBtnLock = () => {
    if (saveBtn) saveBtn.disabled = activeUploads > 0;
  };

  const setSaveStatus = (mode: 'clean' | 'dirty' | 'saved' | 'error', text?: string) => {
    if (!saveStatus) return;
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
    if (section === 'theme') themeDirty = true;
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

  const makePanelWithTitle = (headingText: string): HTMLDivElement => {
    const panel = document.createElement('div');
    panel.className = 'adm-panel adm-form';
    const h = document.createElement('h2');
    h.className = 'adm-block-heading';
    h.textContent = headingText;
    panel.appendChild(h);
    return panel;
  };

  const makeField = (labelText: string, inputEl: HTMLElement, helpText = ''): HTMLElement => {
    const wrap = document.createElement('div');
    wrap.className = 'adm-field';
    const label = document.createElement('label');
    label.className = 'adm-label';
    label.textContent = labelText;
    wrap.appendChild(label);
    wrap.appendChild(inputEl);
    if (helpText) {
      const help = document.createElement('span');
      help.className = 'adm-hint';
      help.style.fontSize = '0.8rem';
      help.textContent = helpText;
      wrap.appendChild(help);
    }
    return wrap;
  };

  const makeTextField = (
    labelText: string,
    val: string,
    onChange: (v: string) => void,
    multiline = false,
    helpText = ''
  ): HTMLElement => {
    if (multiline) {
      const ta = document.createElement('textarea');
      ta.className = 'adm-input';
      ta.rows = 3;
      ta.value = val;
      ta.addEventListener('input', () => {
        onChange(ta.value);
        markDirty();
      });
      return makeField(labelText, ta, helpText);
    }
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'adm-input';
    input.value = val;
    input.addEventListener('input', () => {
      onChange(input.value);
      markDirty();
    });
    return makeField(labelText, input, helpText);
  };

  const makeLinkField = (
    labelText: string,
    val: string,
    onChange: (v: string) => void,
    helpText = 'Example: /videos or https://instagram.com/yourname'
  ): HTMLElement => {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'adm-input';
    input.placeholder = '/page or https://...';
    input.value = val;
    input.addEventListener('input', () => {
      const trimmed = input.value.trim();
      if (!trimmed || isSafeHref(trimmed)) {
        onChange(trimmed);
        markDirty();
      }
    });
    return makeField(labelText, input, helpText);
  };

  const makeVisibilityToggle = (
    labelText: string,
    isVisible: boolean,
    onToggle: (next: boolean) => void
  ): HTMLElement => {
    const bar = document.createElement('div');
    bar.className = 'adm-panel';
    bar.style.display = 'flex';
    bar.style.flexWrap = 'wrap';
    bar.style.gap = '0.75rem';
    bar.style.alignItems = 'center';
    bar.style.justifyContent = 'space-between';

    const lbl = document.createElement('span');
    lbl.className = 'adm-label';
    lbl.textContent = `${labelText}: ${isVisible ? 'Shown on website' : 'Hidden from website'}`;

    const btn = makeBtn(
      isVisible ? 'Hide on Website' : 'Show on Website',
      `adm-btn adm-btn-sm${isVisible ? '' : ' adm-btn-primary'}`,
      () => {
        onToggle(!isVisible);
        markDirty();
        renderPage();
      }
    );

    bar.appendChild(lbl);
    bar.appendChild(btn);
    return bar;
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
    input.placeholder = 'Paste photo link (https://...)';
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
    label.textContent = 'Video File or Link';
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
    uploadedHint.textContent = isDirectUpload ? 'Video uploaded and ready.' : '';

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
        uploadedHint.textContent = 'Video uploaded and ready.';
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

  const renderListEditor = <T>(
    headingText: string,
    items: T[],
    onAdd: () => void,
    renderRow: (item: T, idx: number) => HTMLElement
  ): HTMLElement => {
    const panel = document.createElement('div');
    panel.className = 'adm-panel';

    const head = document.createElement('div');
    head.className = 'adm-editor-head';
    head.style.marginBottom = '1rem';
    const h = document.createElement('h2');
    h.className = 'adm-block-heading';
    h.style.margin = '0';
    h.textContent = headingText;
    head.appendChild(h);
    head.appendChild(
      makeBtn('+ Add Item', 'adm-btn adm-btn-sm adm-btn-primary', () => {
        onAdd();
        markDirty();
        renderPage();
      })
    );
    panel.appendChild(head);

    const listWrap = document.createElement('div');
    listWrap.className = 'adm-form';

    items.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'adm-panel';
      card.style.marginBottom = '0';

      const controls = document.createElement('div');
      controls.className = 'adm-thumb-actions';
      controls.style.marginBottom = '0.75rem';
      controls.appendChild(
        makeBtn('Move Up', 'adm-btn adm-btn-sm', () => {
          if (idx === 0) return;
          const [m] = items.splice(idx, 1);
          items.splice(idx - 1, 0, m);
          markDirty();
          renderPage();
        })
      );
      controls.appendChild(
        makeBtn('Move Down', 'adm-btn adm-btn-sm', () => {
          if (idx === items.length - 1) return;
          const [m] = items.splice(idx, 1);
          items.splice(idx + 1, 0, m);
          markDirty();
          renderPage();
        })
      );
      controls.appendChild(
        makeBtn('Delete', 'adm-btn adm-btn-sm adm-btn-danger', () => {
          if (!window.confirm('Delete this item?')) return;
          items.splice(idx, 1);
          markDirty();
          renderPage();
        })
      );

      card.appendChild(controls);
      card.appendChild(renderRow(item, idx));
      listWrap.appendChild(card);
    });

    panel.appendChild(listWrap);
    return panel;
  };

  const renderMediaPanel = <T extends { hidden?: boolean }>(
    panelTitle: string,
    items: T[],
    getThumb: (item: T) => string,
    getTitle: (item: T, idx: number) => string,
    onAdd: () => void,
    renderEditor: (item: T, idx: number) => HTMLElement
  ): HTMLElement => {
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
          renderPage();
        })
      );
      panel.appendChild(head);
      panel.appendChild(renderEditor(items[editingIndex], editingIndex));
      editorHost.appendChild(panel);
    }

    const mediaPanel = makePanelWithTitle(panelTitle);

    const addBar = document.createElement('div');
    addBar.appendChild(makeBtn('+ Add New', 'adm-btn adm-btn-primary', onAdd));
    mediaPanel.appendChild(addBar);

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
          renderPage();
          editorHost.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        })
      );
      actions.appendChild(
        makeBtn(item.hidden ? 'Show' : 'Hide', 'adm-btn adm-btn-sm', () => {
          item.hidden = !item.hidden;
          markDirty();
          renderPage();
        })
      );
      actions.appendChild(
        makeBtn('←', 'adm-btn adm-btn-sm', () => {
          if (idx === 0) return;
          const [moved] = items.splice(idx, 1);
          items.splice(idx - 1, 0, moved);
          if (editingIndex === idx) editingIndex = idx - 1;
          markDirty();
          renderPage();
        })
      );
      actions.appendChild(
        makeBtn('→', 'adm-btn adm-btn-sm', () => {
          if (idx === items.length - 1) return;
          const [moved] = items.splice(idx, 1);
          items.splice(idx + 1, 0, moved);
          if (editingIndex === idx) editingIndex = idx + 1;
          markDirty();
          renderPage();
        })
      );
      actions.appendChild(
        makeBtn('Delete', 'adm-btn adm-btn-sm adm-btn-danger', () => {
          if (!window.confirm('Delete this item?')) return;
          items.splice(idx, 1);
          editingIndex = null;
          markDirty();
          renderPage();
        })
      );

      body.appendChild(actions);
      card.appendChild(body);
      grid.appendChild(card);
    });

    mediaPanel.appendChild(grid);
    return mediaPanel;
  };

  const renderThemeSection = () => {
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
          renderPage();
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
          renderPage();
        } catch (e) {
          setSaveStatus('error', (e as Error).message || 'Reset failed');
        }
      })
    );
    topPanel.appendChild(presetsGrid);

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
    heroTitle.textContent = state.hero?.heading || 'PORTFOLIO';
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
    footerBand.textContent = state.footer?.heading || "LET'S MAKE SOMETHING.";
    footerBand.style.fontFamily = `'${themeState.fonts.headings}', sans-serif`;
    footerBand.style.fontSize = '1.2rem';

    preview.appendChild(heroBand);
    preview.appendChild(workBand);
    preview.appendChild(footerBand);
    topPanel.appendChild(preview);
    bodyEl.appendChild(topPanel);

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
        renderPage();
      });
      return makeField(label, select);
    };

    fontsBody.appendChild(
      makeFontSelect('Welcome Title Font', HERO_FONTS, themeState.fonts.hero, (v) => {
        themeState.fonts.hero = v;
      })
    );
    fontsBody.appendChild(
      makeFontSelect('Section Headings Font', HEADING_FONTS, themeState.fonts.headings, (v) => {
        themeState.fonts.headings = v;
      })
    );
    fontsBody.appendChild(
      makeFontSelect('Body Text Font', BODY_FONTS, themeState.fonts.body, (v) => {
        themeState.fonts.body = v;
      })
    );
    fontsDetails.appendChild(fontsBody);
    bodyEl.appendChild(fontsDetails);

    const colorsDetails = document.createElement('details');
    colorsDetails.className = 'adm-details';
    const colorsSummary = document.createElement('summary');
    colorsSummary.textContent = 'Advanced: Colors';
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
    const panel = makePanelWithTitle('Login Details');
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
    form.appendChild(makeField('New Password (at least 6 characters)', newPwIn));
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
        showAccountMsg('Login details updated.', false);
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

  const renderPage = () => {
    if (section === 'dashboard') return;

    clearEl(subtabsEl);
    clearEl(editorHost);
    clearEl(bodyEl);

    if (section === 'theme') {
      renderThemeSection();
      return;
    }

    if (section === 'account') {
      renderAccountSection();
      return;
    }

    if (section === 'opening') {
      bodyEl.appendChild(
        makeVisibilityToggle('Opening Animation', state.visibility!.intro !== false, (v) => {
          state.visibility!.intro = v;
        })
      );
      const textPanel = makePanelWithTitle('Text');
      textPanel.appendChild(
        makeTextField('First Word', state.intro!.leftText || '', (v) => {
          state.intro!.leftText = v;
        }, false, 'Shown on the left side before the split.')
      );
      textPanel.appendChild(
        makeTextField('Second Word', state.intro!.rightText || '', (v) => {
          state.intro!.rightText = v;
        }, false, 'Shown on the right side before the split.')
      );
      textPanel.appendChild(
        makeTextField('Skip Button Text', state.intro!.skipLabel || '', (v) => {
          state.intro!.skipLabel = v;
        })
      );
      bodyEl.appendChild(textPanel);

      bodyEl.appendChild(
        renderMediaPanel(
          'Photos/Videos',
          state.introPhotos,
          (item) => item.image,
          (_, idx) => `Opening Photo ${idx + 1}`,
          () => {
            state.introPhotos.push({ id: `intro-${Date.now()}`, image: '', hidden: false });
            editingIndex = state.introPhotos.length - 1;
            markDirty();
            renderPage();
          },
          (item) =>
            makeImageField('Photo', item.image, (url) => {
              item.image = url;
            })
        )
      );
      return;
    }

    if (section === 'welcome') {
      bodyEl.appendChild(
        makeVisibilityToggle('Welcome Screen', state.visibility!.hero !== false, (v) => {
          state.visibility!.hero = v;
        })
      );
      const textPanel = makePanelWithTitle('Text');
      textPanel.appendChild(
        makeTextField('Main Heading', state.hero!.heading || '', (v) => {
          state.hero!.heading = v;
        }, false, 'Large display word shown on the yellow welcome screen.')
      );
      bodyEl.appendChild(textPanel);
      return;
    }

    if (section === 'photos') {
      bodyEl.appendChild(
        makeVisibilityToggle('Home Photo Grid', state.visibility!.photoWall !== false, (v) => {
          state.visibility!.photoWall = v;
        })
      );

      subtabsEl.appendChild(
        makeBtn(
          'Home Photo Grid',
          `adm-subtab${photoSub === 'photoWall' ? ' active' : ''}`,
          () => {
            photoSub = 'photoWall';
            editingIndex = null;
            renderPage();
          }
        )
      );
      subtabsEl.appendChild(
        makeBtn(
          'Photography Page Gallery',
          `adm-subtab${photoSub === 'photography' ? ' active' : ''}`,
          () => {
            photoSub = 'photography';
            editingIndex = null;
            renderPage();
          }
        )
      );

      if (photoSub === 'photoWall') {
        bodyEl.appendChild(
          renderMediaPanel(
            'Photos/Videos',
            state.photoWall,
            (item) => item.image,
            (_, idx) => `Grid Photo ${idx + 1}`,
            () => {
              state.photoWall.push({ id: `pw-${Date.now()}`, image: '', hidden: false });
              editingIndex = state.photoWall.length - 1;
              markDirty();
              renderPage();
            },
            (item) =>
              makeImageField('Photo', item.image, (url) => {
                item.image = url;
              })
          )
        );
      } else {
        const textPanel = makePanelWithTitle('Text');
        const pPhoto = state.pages!.photography!;
        textPanel.appendChild(
          makeTextField('Gallery Heading', pPhoto.heading || '', (v) => {
            pPhoto.heading = v;
          })
        );
        textPanel.appendChild(
          makeTextField('Gallery Subtitle', pPhoto.subheading || '', (v) => {
            pPhoto.subheading = v;
          })
        );
        bodyEl.appendChild(textPanel);

        bodyEl.appendChild(
          renderMediaPanel(
            'Photos/Videos',
            state.photography,
            (item) => item.image,
            (item, idx) => item.title || `Photo ${idx + 1}`,
            () => {
              state.photography.push({
                id: `photo-${Date.now()}`,
                title: 'New Photo',
                category: 'Wedding',
                aspectClass: 'aspect-4-5',
                image: '',
                hidden: false,
              });
              editingIndex = state.photography.length - 1;
              markDirty();
              renderPage();
            },
            (item: SeedMediaItem) => {
              const wrap = document.createElement('div');
              wrap.className = 'adm-form';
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

              wrap.appendChild(
                makeTextField('Photo Title', item.title || '', (v) => {
                  item.title = v;
                })
              );
              wrap.appendChild(makeField('Category', catSelect));
              wrap.appendChild(
                makeImageField('Photo', item.image, (url) => {
                  item.image = url;
                })
              );
              return wrap;
            }
          )
        );
      }
      return;
    }

    if (section === 'showreel') {
      bodyEl.appendChild(
        makeVisibilityToggle('Showreel & Highlights', state.visibility!.showreel !== false, (v) => {
          state.visibility!.showreel = v;
        })
      );
      bodyEl.appendChild(
        renderMediaPanel(
          'Photos/Videos',
          state.workBlocks,
          (b) => b.image,
          (b, idx) => b.cardTitle || b.title || `Card ${idx + 1}`,
          () => {
            state.workBlocks.push({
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
            editingIndex = state.workBlocks.length - 1;
            markDirty();
            renderPage();
          },
          (block: SeedWorkBlock) => {
            const wrap = document.createElement('div');
            wrap.className = 'adm-form';
            const posterFieldHost = document.createElement('div');
            const renderPosterField = () => {
              clearEl(posterFieldHost);
              posterFieldHost.appendChild(
                makeImageField('Cover Photo (auto-created or custom)', block.image || '', (url) => {
                  block.image = url;
                })
              );
            };
            renderPosterField();

            wrap.appendChild(
              makeTextField('Section Title', block.title || '', (v) => {
                block.title = v;
              })
            );
            wrap.appendChild(
              makeTextField('Card Title', block.cardTitle || '', (v) => {
                block.cardTitle = v;
              })
            );
            wrap.appendChild(
              makeTextField('Small Subtitle', block.cardMeta || '', (v) => {
                block.cardMeta = v;
              })
            );
            wrap.appendChild(
              makeTextField('Button Text', block.viewMoreLabel || '', (v) => {
                block.viewMoreLabel = v;
              })
            );
            wrap.appendChild(
              makeLinkField('Button Link', block.viewMoreHref || '', (v) => {
                block.viewMoreHref = v;
              })
            );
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
        )
      );
      return;
    }

    if (section === 'videos' || section === 'reels') {
      const isVideos = section === 'videos';
      bodyEl.appendChild(
        makeVisibilityToggle(
          isVideos ? 'Videos Section' : 'Reels Section',
          isVideos ? state.visibility!.videos !== false : state.visibility!.reels !== false,
          (v) => {
            if (isVideos) state.visibility!.videos = v;
            else state.visibility!.reels = v;
          }
        )
      );

      const textPanel = makePanelWithTitle('Text');
      const pVid = state.pages!.videos!;
      if (isVideos) {
        textPanel.appendChild(
          makeTextField('Heading', pVid.heading || '', (v) => {
            pVid.heading = v;
          })
        );
        textPanel.appendChild(
          makeTextField('Subtitle', pVid.subheading || '', (v) => {
            pVid.subheading = v;
          })
        );
      } else {
        textPanel.appendChild(
          makeTextField('Heading', pVid.reelsHeading || '', (v) => {
            pVid.reelsHeading = v;
          })
        );
        textPanel.appendChild(
          makeTextField('Subtitle', pVid.reelsSubheading || '', (v) => {
            pVid.reelsSubheading = v;
          })
        );
      }
      bodyEl.appendChild(textPanel);

      const list = state[section];
      bodyEl.appendChild(
        renderMediaPanel(
          'Photos/Videos',
          list,
          (item) => item.thumbnail,
          (item, idx) => item.title || `Video ${idx + 1}`,
          () => {
            list.push({
              id: `${section}-${Date.now()}`,
              title: 'New Video',
              category: '',
              duration: '',
              thumbnail: '',
              videoUrl: '',
              hidden: false,
            });
            editingIndex = list.length - 1;
            markDirty();
            renderPage();
          },
          (item: SeedVideoItem) => {
            const wrap = document.createElement('div');
            wrap.className = 'adm-form';
            const thumbFieldHost = document.createElement('div');
            const renderThumbField = () => {
              clearEl(thumbFieldHost);
              thumbFieldHost.appendChild(
                makeImageField(
                  'Cover Photo (auto-created or custom)',
                  item.thumbnail || '',
                  (url) => {
                    item.thumbnail = url;
                  }
                )
              );
            };
            renderThumbField();

            wrap.appendChild(
              makeTextField('Title', item.title || '', (v) => {
                item.title = v;
              })
            );
            wrap.appendChild(
              makeTextField('Category', item.category || '', (v) => {
                item.category = v;
              })
            );
            if (isVideos) {
              wrap.appendChild(
                makeTextField('Length (example: 02:30)', item.duration || '', (v) => {
                  item.duration = v;
                })
              );
            }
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
        )
      );
      return;
    }

    if (section === 'before-after') {
      bodyEl.appendChild(
        makeVisibilityToggle('Before & After', state.visibility!.beforeAfter !== false, (v) => {
          state.visibility!.beforeAfter = v;
          state.beforeAfter.hidden = !v;
        })
      );

      const textPanel = makePanelWithTitle('Text');
      const pEdit = state.pages!.editing!;
      textPanel.appendChild(
        makeTextField('Page Heading', pEdit.heading || '', (v) => {
          pEdit.heading = v;
        })
      );
      textPanel.appendChild(
        makeTextField('Page Subtitle', pEdit.subheading || '', (v) => {
          pEdit.subheading = v;
        })
      );
      textPanel.appendChild(
        makeTextField('Left Label (Before)', pEdit.beforeLabel || '', (v) => {
          pEdit.beforeLabel = v;
        })
      );
      textPanel.appendChild(
        makeTextField('Right Label (After)', pEdit.afterLabel || '', (v) => {
          pEdit.afterLabel = v;
        })
      );
      bodyEl.appendChild(textPanel);

      const mediaPanel = makePanelWithTitle('Photos/Videos');
      mediaPanel.appendChild(
        makeImageField('Before Photo (Raw)', state.beforeAfter.beforeImage, (url) => {
          state.beforeAfter.beforeImage = url;
        })
      );
      mediaPanel.appendChild(
        makeImageField('After Photo (Edited)', state.beforeAfter.afterImage, (url) => {
          state.beforeAfter.afterImage = url;
        })
      );
      bodyEl.appendChild(mediaPanel);
      return;
    }

    if (section === 'about') {
      bodyEl.appendChild(
        makeVisibilityToggle('About Section', state.visibility!.about !== false, (v) => {
          state.visibility!.about = v;
        })
      );

      const textPanel = makePanelWithTitle('Text');
      textPanel.appendChild(
        makeTextField('Name (Home Page)', state.about.name || '', (v) => {
          state.about.name = v;
        })
      );
      textPanel.appendChild(
        makeTextField('Role / Tagline', state.about.role || '', (v) => {
          state.about.role = v;
        })
      );
      textPanel.appendChild(
        makeTextField('Quote (Home Page)', state.about.quote || '', (v) => {
          state.about.quote = v;
        }, true)
      );
      textPanel.appendChild(
        makeTextField('About Page Heading', state.about.pageHeading || '', (v) => {
          state.about.pageHeading = v;
        })
      );
      textPanel.appendChild(
        makeTextField('About Page Bio', state.about.bio || '', (v) => {
          state.about.bio = v;
        }, true)
      );
      textPanel.appendChild(
        makeTextField('Button Text', state.about.ctaLabel || '', (v) => {
          state.about.ctaLabel = v;
        })
      );
      textPanel.appendChild(
        makeLinkField('Button Link', state.about.ctaHref || '', (v) => {
          state.about.ctaHref = v;
        })
      );
      bodyEl.appendChild(textPanel);

      const mediaPanel = makePanelWithTitle('Photos/Videos');
      mediaPanel.appendChild(
        makeImageField('Portrait Photo', state.about.portraitImage, (url) => {
          state.about.portraitImage = url;
        })
      );
      bodyEl.appendChild(mediaPanel);

      const details = state.about.details!;
      bodyEl.appendChild(
        renderListEditor<AboutDetailData>(
          'Quick Details Grid',
          details,
          () => details.push({ label: 'LABEL', value: 'VALUE' }),
          (d) => {
            const w = document.createElement('div');
            w.className = 'adm-form';
            w.appendChild(
              makeTextField('Label', d.label, (v) => {
                d.label = v;
              })
            );
            w.appendChild(
              makeTextField('Value', d.value, (v) => {
                d.value = v;
              })
            );
            return w;
          }
        )
      );

      bodyEl.appendChild(
        makeVisibilityToggle('Services Section', state.visibility!.services !== false, (v) => {
          state.visibility!.services = v;
        })
      );
      const svcTextPanel = makePanelWithTitle('Services Text');
      svcTextPanel.appendChild(
        makeTextField('Services Heading', state.services!.heading || '', (v) => {
          state.services!.heading = v;
        })
      );
      svcTextPanel.appendChild(
        makeTextField('Services Subtitle', state.services!.subheading || '', (v) => {
          state.services!.subheading = v;
        })
      );
      bodyEl.appendChild(svcTextPanel);

      const svcItems = state.services!.items!;
      bodyEl.appendChild(
        renderListEditor<ServiceItemData>(
          'Service Cards',
          svcItems,
          () =>
            svcItems.push({
              id: `service-${Date.now()}`,
              title: 'NEW SERVICE',
              description: '',
            }),
          (s) => {
            const w = document.createElement('div');
            w.className = 'adm-form';
            w.appendChild(
              makeTextField('Title', s.title, (v) => {
                s.title = v;
              })
            );
            w.appendChild(
              makeTextField('Description', s.description, (v) => {
                s.description = v;
              }, true)
            );
            return w;
          }
        )
      );
      return;
    }

    if (section === 'contact') {
      bodyEl.appendChild(
        makeVisibilityToggle('Contact Page', state.visibility!.contact !== false, (v) => {
          state.visibility!.contact = v;
        })
      );
      const cPanel = makePanelWithTitle('Text');
      cPanel.appendChild(
        makeTextField('Contact Heading', state.contact!.heading || '', (v) => {
          state.contact!.heading = v;
        })
      );
      cPanel.appendChild(
        makeTextField('Contact Subtitle', state.contact!.subheading || '', (v) => {
          state.contact!.subheading = v;
        })
      );
      cPanel.appendChild(
        makeTextField('WhatsApp Button Text', state.contact!.whatsappLabel || '', (v) => {
          state.contact!.whatsappLabel = v;
        })
      );

      // WhatsApp number (Country code + number + Test on WhatsApp)
      const waParsed = parseWhatsAppHref(state.contact!.whatsappHref || '');
      const waWrap = document.createElement('div');
      waWrap.className = 'adm-field';
      const waLabel = document.createElement('label');
      waLabel.className = 'adm-label';
      waLabel.textContent = 'WhatsApp number';
      waWrap.appendChild(waLabel);

      const waRow = document.createElement('div');
      waRow.className = 'adm-row';

      const codeIn = document.createElement('input');
      codeIn.type = 'text';
      codeIn.className = 'adm-input';
      codeIn.style.maxWidth = '5.5rem';
      codeIn.placeholder = '91';
      codeIn.value = waParsed.code;
      codeIn.setAttribute('aria-label', 'Country code');

      const numIn = document.createElement('input');
      numIn.type = 'tel';
      numIn.className = 'adm-input';
      numIn.placeholder = 'Phone number';
      numIn.value = waParsed.number;
      numIn.setAttribute('aria-label', 'WhatsApp phone number');

      const testBtn = document.createElement('a');
      testBtn.className = 'adm-btn';
      testBtn.textContent = 'Test on WhatsApp';
      testBtn.target = '_blank';
      testBtn.rel = 'noopener noreferrer';

      const waMsg = document.createElement('span');
      waMsg.className = 'adm-hint';
      waMsg.style.fontSize = '0.8rem';

      const syncWhatsApp = (fromInput: boolean) => {
        const { href, valid } = buildWhatsAppHref(codeIn.value, numIn.value);
        if (valid) {
          state.contact!.whatsappHref = href;
          testBtn.href = href;
          testBtn.style.pointerEvents = '';
          testBtn.style.opacity = '';
          waMsg.textContent = `Link ready: ${href}`;
          waMsg.style.color = '';
        } else {
          if (fromInput && !numIn.value.replace(/\D/g, '')) {
            state.contact!.whatsappHref = '';
          }
          testBtn.removeAttribute('href');
          testBtn.style.pointerEvents = 'none';
          testBtn.style.opacity = '0.5';
          waMsg.textContent = numIn.value.trim()
            ? 'Enter a valid phone number (8–15 digits).'
            : 'Enter your country code and phone number.';
          waMsg.style.color = numIn.value.trim() ? 'var(--adm-danger)' : '';
        }
        if (fromInput) markDirty();
      };

      codeIn.addEventListener('input', () => syncWhatsApp(true));
      numIn.addEventListener('input', () => syncWhatsApp(true));
      syncWhatsApp(false);

      waRow.appendChild(codeIn);
      waRow.appendChild(numIn);
      waRow.appendChild(testBtn);
      waWrap.appendChild(waRow);
      waWrap.appendChild(waMsg);
      cPanel.appendChild(waWrap);
      cPanel.appendChild(
        makeTextField('Instagram Button Text', state.contact!.instagramLabel || '', (v) => {
          state.contact!.instagramLabel = v;
        })
      );
      cPanel.appendChild(
        makeLinkField('Instagram Link', state.contact!.instagramHref || '', (v) => {
          state.contact!.instagramHref = v;
        })
      );
      bodyEl.appendChild(cPanel);

      bodyEl.appendChild(
        makeVisibilityToggle('Footer', state.visibility!.footer !== false, (v) => {
          state.visibility!.footer = v;
        })
      );
      const fPanel = makePanelWithTitle('Footer Text');
      fPanel.appendChild(
        makeTextField('Footer Giant Heading', state.footer!.heading || '', (v) => {
          state.footer!.heading = v;
        })
      );
      fPanel.appendChild(
        makeTextField('Copyright Line', state.footer!.copyright || '', (v) => {
          state.footer!.copyright = v;
        })
      );
      bodyEl.appendChild(fPanel);

      const cells = state.footer!.cells!;
      bodyEl.appendChild(
        renderListEditor<FooterCellData>(
          'Footer Link Cards',
          cells,
          () => cells.push({ label: 'NEW LINK', sublabel: '', href: '/', external: false }),
          (cell) => {
            const w = document.createElement('div');
            w.className = 'adm-form';
            w.appendChild(
              makeTextField('Title', cell.label, (v) => {
                cell.label = v;
              })
            );
            w.appendChild(
              makeTextField('Small Subtitle', cell.sublabel, (v) => {
                cell.sublabel = v;
              })
            );
            w.appendChild(
              makeLinkField('Link', cell.href, (v) => {
                cell.href = v;
                cell.external = v.startsWith('https://');
              })
            );
            return w;
          }
        )
      );
      return;
    }

    if (section === 'menu') {
      bodyEl.appendChild(
        makeVisibilityToggle('Top Menu Bar', state.visibility!.navbar !== false, (v) => {
          state.visibility!.navbar = v;
        })
      );
      const navPanel = makePanelWithTitle('Text');
      navPanel.appendChild(
        makeTextField('Site Name', state.navbar!.brandName || '', (v) => {
          state.navbar!.brandName = v;
        })
      );
      bodyEl.appendChild(navPanel);

      const navLinks = state.navbar!.links!;
      bodyEl.appendChild(
        renderListEditor<NavLinkData>(
          'Menu Links',
          navLinks,
          () => navLinks.push({ label: 'NEW PAGE', href: '/' }),
          (link) => {
            const w = document.createElement('div');
            w.className = 'adm-form';
            w.appendChild(
              makeTextField('Label', link.label, (v) => {
                link.label = v;
              })
            );
            w.appendChild(
              makeLinkField('Page Link', link.href, (v) => {
                link.href = v;
              })
            );
            return w;
          }
        )
      );

      const pagesPanel = makePanelWithTitle('Other Page Headings');
      const pPhoto = state.pages!.photography!;
      pagesPanel.appendChild(
        makeTextField('Photography Page Heading', pPhoto.heading || '', (v) => {
          pPhoto.heading = v;
        })
      );
      pagesPanel.appendChild(
        makeTextField('Photography Page Subtitle', pPhoto.subheading || '', (v) => {
          pPhoto.subheading = v;
        })
      );

      const pVid = state.pages!.videos!;
      pagesPanel.appendChild(
        makeTextField('Videos Page Heading', pVid.heading || '', (v) => {
          pVid.heading = v;
        })
      );
      pagesPanel.appendChild(
        makeTextField('Videos Page Subtitle', pVid.subheading || '', (v) => {
          pVid.subheading = v;
        })
      );
      pagesPanel.appendChild(
        makeTextField('Reels Section Heading', pVid.reelsHeading || '', (v) => {
          pVid.reelsHeading = v;
        })
      );
      pagesPanel.appendChild(
        makeTextField('Reels Section Subtitle', pVid.reelsSubheading || '', (v) => {
          pVid.reelsSubheading = v;
        })
      );

      const pEdit = state.pages!.editing!;
      pagesPanel.appendChild(
        makeTextField('Before & After Page Heading', pEdit.heading || '', (v) => {
          pEdit.heading = v;
        })
      );
      pagesPanel.appendChild(
        makeTextField('Before & After Page Subtitle', pEdit.subheading || '', (v) => {
          pEdit.subheading = v;
        })
      );
      bodyEl.appendChild(pagesPanel);
    }
  };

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
    renderPage();
  };

  saveBtn?.addEventListener('click', async () => {
    try {
      if (section === 'theme') {
        const cleanTheme = sanitizeTheme(themeState);
        await set(ref(db, 'theme'), cleanTheme);
        themeState = cleanTheme;
        themeDirty = false;
      } else {
        await update(ref(db, 'content'), state);
        contentDirty = false;
      }
      setSaveStatus('saved', 'Saved');
    } catch (e) {
      setSaveStatus('error', (e as Error).message || 'Could not save');
    }
  });

  document.getElementById('admin-seed-btn')?.addEventListener('click', async () => {
    if (!window.confirm('Load sample photos and videos into your site?')) return;
    try {
      const cloned = JSON.parse(JSON.stringify(sampleSeedContent)) as ContentData;
      await update(ref(db, 'content'), cloned);
      const snap = await get(ref(db, 'content'));
      state = normalizeContent(snap.exists() ? (snap.val() as Partial<ContentData>) : cloned);
      contentDirty = false;
      setSaveStatus('saved', 'Saved');
      window.alert('Sample content loaded.');
    } catch (e) {
      window.alert((e as Error).message || 'Could not load sample content');
    }
  });

  document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
    if ((contentDirty || themeDirty) && !window.confirm('You have unsaved changes. Log out anyway?')) {
      return;
    }
    contentDirty = false;
    themeDirty = false;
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
