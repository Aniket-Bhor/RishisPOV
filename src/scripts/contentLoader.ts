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

export function isSafeHref(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;
  return isValidHttpsUrl(trimmed);
}

function normalizeWhatsAppHref(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'wa.me') {
      const digits = parsed.pathname.replace(/\D/g, '');
      return digits ? `https://wa.me/${digits}` : '';
    }
    if (host === 'web.whatsapp.com' || host === 'api.whatsapp.com') {
      const digits = (parsed.searchParams.get('phone') || '').replace(/\D/g, '');
      return digits ? `https://wa.me/${digits}` : '';
    }
  } catch {
    return '';
  }
  return trimmed;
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

function setTextOrHide(id: string, value: unknown): void {
  const el = document.getElementById(id);
  if (!el || value === undefined) return;
  const str = typeof value === 'string' ? value.trim() : '';
  if (str) {
    el.textContent = str;
    el.classList.remove('hidden');
  } else {
    el.textContent = '';
    el.classList.add('hidden');
  }
}

function setLinkOrHide(id: string, label: unknown, href: unknown): void {
  const el = document.getElementById(id) as HTMLAnchorElement | null;
  if (!el || (label === undefined && href === undefined)) return;
  const labelStr = typeof label === 'string' ? label.trim() : el.textContent?.trim() || '';
  const hrefStr = typeof href === 'string' ? href.trim() : el.getAttribute('href') || '';
  if (labelStr && isSafeHref(hrefStr)) {
    el.textContent = labelStr;
    el.setAttribute('href', hrefStr);
    el.classList.remove('hidden');
  } else {
    el.textContent = '';
    el.classList.add('hidden');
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

function createArrowSvg(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '24');
  svg.setAttribute('height', '24');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('stroke-linecap', 'square');
  path.setAttribute('d', 'M7 17L17 7M9 7h8v8');
  svg.appendChild(path);
  return svg;
}

export function populateIntroFromContent(content: Partial<ContentData> | null): void {
  const preloader = document.getElementById('preloader');
  if (preloader && content?.visibility?.intro === false) {
    preloader.classList.add('hidden');
  }

  if (content?.intro) {
    const leftEl = preloader?.querySelector('.preloader-left');
    const rightEl = preloader?.querySelector('.preloader-right');
    const skipEl = document.getElementById('preloader-skip');

    if (leftEl && content.intro.leftText !== undefined) {
      leftEl.textContent = content.intro.leftText;
      leftEl.classList.toggle('hidden', !content.intro.leftText.trim());
    }
    if (rightEl && content.intro.rightText !== undefined) {
      rightEl.textContent = content.intro.rightText;
      rightEl.classList.toggle('hidden', !content.intro.rightText.trim());
    }
    if (skipEl && content.intro.skipLabel !== undefined) {
      skipEl.textContent = content.intro.skipLabel;
      skipEl.classList.toggle('hidden', !content.intro.skipLabel.trim());
    }
  }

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

  const section = document.getElementById('photo-wall-section');
  if (content?.visibility?.photoWall === false) {
    section?.classList.add('hidden');
    return;
  }

  const items = Array.isArray(content?.photoWall) ? content.photoWall : [];
  const visible = items.filter((item) => !item?.hidden && isValidHttpsUrl(item?.image));
  section?.classList.toggle('hidden', visible.length === 0);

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

  const section = document.getElementById('work-blocks');
  if (content?.visibility?.showreel === false) {
    section?.classList.add('hidden');
    return;
  }

  const items = Array.isArray(content?.workBlocks) ? content.workBlocks : [];
  const visible = items.filter((b: SeedWorkBlock) => !b?.hidden);
  section?.classList.toggle('hidden', visible.length === 0);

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
    if (block.viewMoreLabel && isSafeHref(block.viewMoreHref)) {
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
      (cardEl as HTMLAnchorElement).href = isSafeHref(block.viewMoreHref)
        ? block.viewMoreHref
        : '/editing';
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
  const photoCfg = content?.pages?.photography;
  if (photoCfg) {
    setTextOrHide('photo-page-heading', photoCfg.heading);
    setTextOrHide('photo-page-subheading', photoCfg.subheading);
  }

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
  const vidCfg = content?.pages?.videos;
  if (vidCfg) {
    setTextOrHide('videos-page-heading', vidCfg.heading);
    setTextOrHide('videos-page-subheading', vidCfg.subheading);
    setTextOrHide('reels-page-heading', vidCfg.reelsHeading);
    setTextOrHide('reels-page-subheading', vidCfg.reelsSubheading);
  }

  const videosSection = document.getElementById('videos-grid-section');
  const videosHeader = document.getElementById('videos-page-section');
  if (content?.visibility?.videos === false) {
    videosSection?.classList.add('hidden');
    videosHeader?.classList.add('hidden');
  }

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

  const reelsSection = document.getElementById('reels');
  if (content?.visibility?.reels === false) {
    reelsSection?.classList.add('hidden');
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
  const editCfg = content?.pages?.editing;
  if (editCfg) {
    setTextOrHide('editing-page-heading', editCfg.heading);
    setTextOrHide('editing-page-subheading', editCfg.subheading);
    setTextOrHide('ba-before-label', editCfg.beforeLabel);
    setTextOrHide('ba-after-label', editCfg.afterLabel);
  }

  const sliderSection = document.getElementById('editing-slider-section');
  if (content?.visibility?.beforeAfter === false || content?.beforeAfter?.hidden) {
    sliderSection?.classList.add('hidden');
  }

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

function populateAboutAndServices(content: Partial<ContentData> | null): void {
  const homeAboutSection = document.getElementById('home-about-section');
  const aboutPageSection = document.getElementById('about-page-section');
  if (content?.visibility?.about === false) {
    homeAboutSection?.classList.add('hidden');
    aboutPageSection?.classList.add('hidden');
  }

  const about = content?.about;
  if (about) {
    setTextOrHide('home-about-name', about.name);
    setTextOrHide('home-about-role', about.role);
    setTextOrHide('home-about-quote', about.quote);
    setTextOrHide('about-page-heading', about.pageHeading);
    setTextOrHide('about-page-subheading', about.pageSubheading);
    setTextOrHide('about-page-bio', about.bio);
    const ctaHref =
      about.ctaHref?.replace(/\/+$/, '') === '/contact' ? '#site-footer' : about.ctaHref;
    setLinkOrHide('about-page-cta', about.ctaLabel, ctaHref);

    if (Array.isArray(about.details)) {
      const detailsWrap = document.getElementById('home-about-details');
      if (detailsWrap) {
        clearElement(detailsWrap);
        about.details.forEach((d) => {
          if (!d.label && !d.value) return;
          const cell = document.createElement('div');
          cell.className = 'about-detail-cell';
          if (d.label) {
            const lbl = document.createElement('span');
            lbl.className = 'about-detail-label';
            lbl.textContent = d.label;
            cell.appendChild(lbl);
          }
          if (d.value) {
            const val = document.createElement('span');
            val.className = 'about-detail-value';
            val.textContent = d.value;
            cell.appendChild(val);
          }
          detailsWrap.appendChild(cell);
        });
      }
    }
  }

  const targets = [
    document.getElementById('home-about-portrait'),
    document.getElementById('about-page-portrait'),
  ];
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

  // Services
  const servicesSection = document.getElementById('services-page-section');
  if (content?.visibility?.services === false) {
    servicesSection?.classList.add('hidden');
  }
  const services = content?.services;
  if (services) {
    setTextOrHide('services-page-heading', services.heading);
    setTextOrHide('services-page-subheading', services.subheading);
    if (Array.isArray(services.items)) {
      const grid = document.getElementById('services-grid');
      if (grid) {
        clearElement(grid);
        services.items
          .filter((item) => !item.hidden && (item.title || item.description))
          .forEach((item) => {
            const card = document.createElement('article');
            card.className = 'service-card';
            if (item.title) {
              const h3 = document.createElement('h3');
              h3.className = 'service-title';
              h3.textContent = item.title;
              card.appendChild(h3);
            }
            if (item.description) {
              const p = document.createElement('p');
              p.className = 'service-desc';
              p.textContent = item.description;
              card.appendChild(p);
            }
            grid.appendChild(card);
          });
      }
    }
  }
}

function populateContactAndFooter(content: Partial<ContentData> | null): void {
  const c = content?.contact;
  const savedWa = normalizeWhatsAppHref(c?.whatsappHref);
  const savedIg = c?.instagramHref && isValidHttpsUrl(c.instagramHref) ? c.instagramHref : '';

  const footer = document.getElementById('site-footer');
  if (content?.visibility?.footer === false) {
    footer?.classList.add('hidden');
    return;
  }

  const f = content?.footer;
  if (f) {
    setTextOrHide('footer-heading', f.heading);
    setTextOrHide('footer-copyright', f.copyright);
    if (Array.isArray(f.cells)) {
      const grid = document.getElementById('footer-cells-grid');
      if (grid) {
        clearElement(grid);
        f.cells
          .filter(
            (cell) =>
              cell.label?.trim() &&
              isSafeHref(cell.href) &&
              cell.href.replace(/\/+$/, '') !== '/contact'
          )
          .forEach((cell) => {
            const isWa = /wa\.me|whatsapp/i.test(cell.href) || /whatsapp/i.test(cell.label);
            const isIg = /instagram\.com/i.test(cell.href) || /instagram/i.test(cell.label);
            let targetHref = cell.href;
            if (isWa && savedWa) targetHref = savedWa;
            else if (isIg && savedIg) targetHref = savedIg;
            else targetHref = normalizeWhatsAppHref(cell.href) || cell.href;

            const a = document.createElement('a');
            a.className = 'footer-cell';
            a.href = targetHref;
            if (cell.external || targetHref.startsWith('https://')) {
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
            }
            const inner = document.createElement('div');
            if (cell.sublabel) {
              const sub = document.createElement('span');
              sub.className = 'footer-cell-sub';
              sub.textContent = cell.sublabel;
              inner.appendChild(sub);
            }
            const lbl = document.createElement('span');
            lbl.className = 'footer-cell-label';
            lbl.textContent = cell.label;
            inner.appendChild(lbl);
            a.appendChild(inner);
            a.appendChild(createArrowSvg());
            grid.appendChild(a);
          });
      }
    }
  }
}

function populateNavbarAndHero(content: Partial<ContentData> | null): void {
  const heroSection = document.getElementById('hero-section');
  if (content?.visibility?.hero === false) {
    heroSection?.classList.add('hidden');
  }
  if (content?.hero?.heading !== undefined) {
    setTextOrHide('hero-heading', content.hero.heading);
  }

  const header = document.getElementById('site-header');
  if (content?.visibility?.navbar === false) {
    header?.classList.add('hidden');
  }

  const nav = content?.navbar;
  if (nav) {
    setTextOrHide('nav-brand-link', nav.brandName);
    if (Array.isArray(nav.links)) {
      const currentPath =
        window.location.pathname === '/'
          ? '/'
          : window.location.pathname.replace(/\/+$/, '');
      const valid = nav.links.filter(
        (l) =>
          l.label?.trim() &&
          isSafeHref(l.href) &&
          l.href.replace(/\/+$/, '') !== '/contact'
      );

      const desktop = document.getElementById('nav-desktop-links');
      const mobile = document.getElementById('mobile-menu');
      if (desktop) {
        clearElement(desktop);
        valid.forEach((l) => {
          const norm = l.href === '/' ? '/' : l.href.replace(/\/+$/, '');
          const a = document.createElement('a');
          a.href = l.href;
          a.textContent = l.label;
          a.className = `nav-link${currentPath === norm ? ' active' : ''}`;
          if (currentPath === norm) a.setAttribute('aria-current', 'page');
          desktop.appendChild(a);
        });
      }
      if (mobile) {
        clearElement(mobile);
        valid.forEach((l) => {
          const norm = l.href === '/' ? '/' : l.href.replace(/\/+$/, '');
          const a = document.createElement('a');
          a.href = l.href;
          a.textContent = l.label;
          a.className = `mobile-nav-link${currentPath === norm ? ' active' : ''}`;
          if (currentPath === norm) a.setAttribute('aria-current', 'page');
          mobile.appendChild(a);
        });
      }
    }
  }
}

export function populatePageFromContent(content: Partial<ContentData> | null): void {
  populateNavbarAndHero(content);
  populatePhotoWall(content);
  populateWorkBlocks(content);
  populatePhotography(content);
  populateVideosAndReels(content);
  populateBeforeAfter(content);
  populateAboutAndServices(content);
  populateContactAndFooter(content);
  document.dispatchEvent(new CustomEvent('rishi:content-loaded'));
}
