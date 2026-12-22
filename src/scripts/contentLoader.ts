import { get, ref } from 'firebase/database';
import { db } from '../firebase';
import type { ContentData, SeedMediaItem, SeedVideoItem, SeedWorkBlock } from '../seed';

export function isValidHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function fetchContentFromDb(): Promise<Partial<ContentData> | null> {
  try {
    const snap = await get(ref(db, 'content'));
    if (!snap.exists()) return null;
    const val = snap.val();
    return val && typeof val === 'object' ? (val as Partial<ContentData>) : null;
  } catch {
    return null;
  }
}

function clearElement(el: Element | null): void {
  if (!el) return;
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

function createPlaySvg(size: number): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'currentColor');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M8 5v14l11-7z');
  svg.appendChild(path);
  return svg;
}

export function populateIntroFromContent(content: Partial<ContentData> | null): void {
  const frameBox = document.querySelector<HTMLElement>('#preloader .preloader-frame');
  if (!frameBox) return;
  clearElement(frameBox);

  const items = Array.isArray(content?.introPhotos) ? content.introPhotos : [];
  items.forEach((item: SeedMediaItem) => {
    if (item?.hidden || !isValidHttpsUrl(item?.image)) return;
    const wrap = document.createElement('div');
    wrap.className = 'preloader-flash-frame';
    const img = document.createElement('img');
    img.src = item.image;
    img.alt = '';
    img.className = 'cover-media';
    img.setAttribute('data-preload-img', '');
    wrap.appendChild(img);
    frameBox.appendChild(wrap);
  });
}

function populatePhotoWall(content: Partial<ContentData> | null): void {
  const grid = document.getElementById('photo-wall-grid');
  if (!grid) return;
  clearElement(grid);

  const items = Array.isArray(content?.photoWall) ? content.photoWall : [];
  const visible = items.filter((item) => !item?.hidden && isValidHttpsUrl(item?.image));

  const section = grid.closest('section');
  if (section) section.classList.toggle('hidden', visible.length === 0);

  visible.forEach((item) => {
    const cell = document.createElement('div');
    cell.className = 'photo-wall-cell';
    const img = document.createElement('img');
    img.src = item.image;
    img.alt = '';
    img.className = 'cover-media';
    img.loading = 'lazy';
    cell.appendChild(img);
    grid.appendChild(cell);
  });
}

function populateWorkBlocks(content: Partial<ContentData> | null): void {
  const container = document.getElementById('work-blocks-list');
  if (!container) return;
  clearElement(container);

  const items = Array.isArray(content?.workBlocks) ? content.workBlocks : [];
  const visible = items.filter((b: SeedWorkBlock) => !b?.hidden);

  const section = container.closest('section');
  if (section) section.classList.toggle('hidden', visible.length === 0);

  visible.forEach((block) => {
    const blockEl = document.createElement('div');
    blockEl.className = 'work-block';
    if (block.id) blockEl.setAttribute('data-block-id', block.id);

    const header = document.createElement('div');
    header.className = 'work-block-header';
    if (block.title) {
      const h2 = document.createElement('h2');
      h2.className = 'work-block-title';
      h2.textContent = block.title;
      header.appendChild(h2);
    }
    if (block.viewMoreLabel && block.viewMoreHref) {
      const a = document.createElement('a');
      a.className = 'work-view-more';
      a.href = block.viewMoreHref;
      a.textContent = block.viewMoreLabel;
      header.appendChild(a);
    }
    blockEl.appendChild(header);

    const canPlayVideo = block.isVideo && isValidHttpsUrl(block.videoUrl);
    const cardEl = document.createElement(canPlayVideo ? 'button' : 'a');
    cardEl.className = 'poster-card';
    if (canPlayVideo) {
      (cardEl as HTMLButtonElement).type = 'button';
      cardEl.setAttribute('data-video-url', block.videoUrl);
      cardEl.setAttribute('data-video-title', block.cardTitle || '');
      cardEl.setAttribute('data-video-vertical', block.isVertical ? 'true' : 'false');
    } else {
      (cardEl as HTMLAnchorElement).href = block.viewMoreHref || '/editing';
    }

    const mediaWrap = document.createElement('div');
    mediaWrap.className = `poster-card-media${block.isVertical ? ' vertical-preview' : ''}`;
    if (isValidHttpsUrl(block.image)) {
      const img = document.createElement('img');
      img.src = block.image;
      img.alt = block.cardTitle || '';
      img.className = 'cover-media';
      img.loading = 'lazy';
      mediaWrap.appendChild(img);
    }
    if (canPlayVideo) {
      const playSpan = document.createElement('span');
      playSpan.className = 'play-btn-round';
      playSpan.setAttribute('aria-hidden', 'true');
      playSpan.appendChild(createPlaySvg(24));
      mediaWrap.appendChild(playSpan);
    }
    cardEl.appendChild(mediaWrap);

    if (block.cardTitle || block.cardMeta) {
      const bar = document.createElement('div');
      bar.className = 'poster-card-bar';
      if (block.cardTitle) {
        const h3 = document.createElement('h3');
        h3.className = 'poster-card-title';
        h3.textContent = block.cardTitle;
        bar.appendChild(h3);
      }
      if (block.cardMeta) {
        const meta = document.createElement('span');
        meta.className = 'poster-card-meta';
        meta.textContent = block.cardMeta;
        bar.appendChild(meta);
      }
      cardEl.appendChild(bar);
    }

    blockEl.appendChild(cardEl);
    container.appendChild(blockEl);
  });
}

function populatePhotography(content: Partial<ContentData> | null): void {
  const grid = document.getElementById('photo-grid');
  if (!grid) return;
  clearElement(grid);

  const items = Array.isArray(content?.photography) ? content.photography : [];
  const visible = items.filter((item) => !item?.hidden && isValidHttpsUrl(item?.image));

  visible.forEach((item) => {
    const article = document.createElement('article');
    article.className = 'masonry-item';
    article.setAttribute('data-category', item.category || '');

    const media = document.createElement('div');
    media.className = `photo-card-media ${item.aspectClass || 'aspect-4-5'}`;

    const img = document.createElement('img');
    img.src = item.image;
    img.alt = item.title || '';
    img.className = 'cover-media';
    img.loading = 'lazy';
    media.appendChild(img);

    if (item.category || item.title) {
      const overlay = document.createElement('div');
      overlay.className = 'photo-card-overlay';
      if (item.category) {
        const cat = document.createElement('span');
        cat.className = 'photo-card-category';
        cat.textContent = item.category;
        overlay.appendChild(cat);
      }
      if (item.title) {
        const h2 = document.createElement('h2');
        h2.className = 'photo-card-title';
        h2.textContent = item.title;
        overlay.appendChild(h2);
      }
      media.appendChild(overlay);
    }

    article.appendChild(media);
    grid.appendChild(article);
  });

  const activeBtn = document.querySelector<HTMLButtonElement>('#photo-filters .filter-btn.active');
  const selected = activeBtn?.dataset.filter || 'All';
  grid.querySelectorAll<HTMLElement>('.masonry-item').forEach((card) => {
    const matches = selected === 'All' || card.dataset.category === selected;
    card.classList.toggle('hidden', !matches);
  });
}

function populateVideosAndReels(content: Partial<ContentData> | null): void {
  const videosGrid = document.getElementById('videos-grid');
  if (videosGrid) {
    clearElement(videosGrid);
    const items = Array.isArray(content?.videos) ? content.videos : [];
    items
      .filter((v: SeedVideoItem) => !v?.hidden && isValidHttpsUrl(v?.videoUrl))
      .forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'video-card';
        btn.setAttribute('data-video-url', item.videoUrl);
        btn.setAttribute('data-video-title', item.title || '');
        btn.setAttribute('data-video-vertical', 'false');

        const thumbWrap = document.createElement('div');
        thumbWrap.className = 'video-thumb-wrap';
        if (isValidHttpsUrl(item.thumbnail)) {
          const img = document.createElement('img');
          img.src = item.thumbnail;
          img.alt = item.title || '';
          img.className = 'cover-media';
          img.loading = 'lazy';
          thumbWrap.appendChild(img);
        }
        if (item.duration) {
          const dur = document.createElement('span');
          dur.className = 'video-duration';
          dur.textContent = item.duration;
          thumbWrap.appendChild(dur);
        }
        const play = document.createElement('span');
        play.className = 'play-circle-sm';
        play.setAttribute('aria-hidden', 'true');
        play.appendChild(createPlaySvg(20));
        thumbWrap.appendChild(play);
        btn.appendChild(thumbWrap);

        if (item.category || item.title) {
          const body = document.createElement('div');
          body.className = 'video-card-body';
          if (item.category) {
            const cat = document.createElement('span');
            cat.className = 'video-card-cat';
            cat.textContent = item.category;
            body.appendChild(cat);
          }
          if (item.title) {
            const h2 = document.createElement('h2');
            h2.className = 'video-card-title';
            h2.textContent = item.title;
            body.appendChild(h2);
          }
          btn.appendChild(body);
        }
        videosGrid.appendChild(btn);
      });
  }

  const reelsRow = document.getElementById('reels-row');
  if (reelsRow) {
    clearElement(reelsRow);
    const items = Array.isArray(content?.reels) ? content.reels : [];
    items
      .filter((r: SeedVideoItem) => !r?.hidden && isValidHttpsUrl(r?.videoUrl))
      .forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'reel-card';
        btn.setAttribute('data-video-url', item.videoUrl);
        btn.setAttribute('data-video-title', item.title || '');
        btn.setAttribute('data-video-vertical', 'true');

        if (isValidHttpsUrl(item.thumbnail)) {
          const img = document.createElement('img');
          img.src = item.thumbnail;
          img.alt = item.title || '';
          img.className = 'cover-media';
          img.loading = 'lazy';
          btn.appendChild(img);
        }

        const play = document.createElement('span');
        play.className = 'play-circle-sm';
        play.setAttribute('aria-hidden', 'true');
        play.appendChild(createPlaySvg(20));
        btn.appendChild(play);

        if (item.category || item.title) {
          const overlay = document.createElement('div');
          overlay.className = 'photo-card-overlay';
          if (item.category) {
            const cat = document.createElement('span');
            cat.className = 'photo-card-category';
            cat.textContent = item.category;
            overlay.appendChild(cat);
          }
          if (item.title) {
            const h3 = document.createElement('h3');
            h3.className = 'photo-card-title';
            h3.textContent = item.title;
            overlay.appendChild(h3);
          }
          btn.appendChild(overlay);
        }
        reelsRow.appendChild(btn);
      });
  }
}

function populateBeforeAfter(content: Partial<ContentData> | null): void {
  const beforeWrap = document.getElementById('ba-before-layer');
  const afterWrap = document.getElementById('ba-after-layer');
  if (!beforeWrap || !afterWrap) return;

  clearElement(beforeWrap);
  clearElement(afterWrap);

  const ba = content?.beforeAfter;
  if (ba?.hidden) return;

  if (isValidHttpsUrl(ba?.afterImage)) {
    const img = document.createElement('img');
    img.src = ba.afterImage;
    img.alt = '';
    img.className = 'cover-media';
    afterWrap.appendChild(img);
  }
  if (isValidHttpsUrl(ba?.beforeImage)) {
    const img = document.createElement('img');
    img.src = ba.beforeImage;
    img.alt = '';
    img.className = 'cover-media';
    beforeWrap.appendChild(img);
  }
}

function populateAboutPortraits(content: Partial<ContentData> | null): void {
  const targets = [
    document.getElementById('home-about-portrait'),
    document.getElementById('about-page-portrait'),
  ];
  const about = content?.about;
  targets.forEach((box) => {
    if (!box) return;
    clearElement(box);
    if (about?.hidden || !isValidHttpsUrl(about?.portraitImage)) return;
    const img = document.createElement('img');
    img.src = about.portraitImage;
    img.alt = '';
    img.loading = 'lazy';
    box.appendChild(img);
  });
}

export function populatePageFromContent(content: Partial<ContentData> | null): void {
  populatePhotoWall(content);
  populateWorkBlocks(content);
  populatePhotography(content);
  populateVideosAndReels(content);
  populateBeforeAfter(content);
  populateAboutPortraits(content);
  document.dispatchEvent(new CustomEvent('rishi:content-loaded'));
}
