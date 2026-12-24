import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

let lenisInstance: Lenis | null = null;
let tickerCallback: ((time: number) => void) | null = null;
let workObserver: IntersectionObserver | null = null;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isMobileViewport(): boolean {
  return window.matchMedia('(max-width: 767px)').matches;
}

export function pauseSmoothScroll(): void {
  lenisInstance?.stop();
}

export function resumeSmoothScroll(): void {
  lenisInstance?.start();
}

export function scrollToTarget(selector: string): void {
  const target = document.querySelector<HTMLElement>(selector);
  if (!target) return;
  if (lenisInstance && !prefersReducedMotion()) {
    lenisInstance.scrollTo(target);
  } else {
    target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }
}

export function destroyMotion(): void {
  if (workObserver) {
    workObserver.disconnect();
    workObserver = null;
  }
  if (tickerCallback) {
    gsap.ticker.remove(tickerCallback);
    tickerCallback = null;
  }
  if (lenisInstance) {
    lenisInstance.destroy();
    lenisInstance = null;
  }
  ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
}

function setupWorkNavbarObserver(): void {
  const header = document.getElementById('site-header');
  const workBlocks = document.getElementById('work-blocks');
  if (!header) return;

  if (header.dataset.navWorkOnly !== 'true' || !workBlocks) {
    header.classList.remove('nav-hidden');
    return;
  }

  workObserver = new IntersectionObserver(
    (entries) => {
      const isVisible = entries.some((entry) => entry.isIntersecting);
      header.classList.toggle('nav-hidden', !isVisible);
    },
    { threshold: 0.05 }
  );
  workObserver.observe(workBlocks);
}

function setupHeroScroll(mobile: boolean): void {
  const hero = document.querySelector<HTMLElement>('.poster-hero');
  const title = document.querySelector<HTMLElement>('.poster-hero-title');
  if (!hero || !title) return;

  gsap.to(title, {
    scale: mobile ? 0.88 : 0.78,
    y: mobile ? -45 : -90,
    opacity: mobile ? 0.6 : 0.45,
    ease: 'none',
    immediateRender: false,
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: 'bottom top',
      scrub: true,
    },
  });
}

function setupPhotoWallEffects(mobile: boolean): void {
  const grid = document.getElementById('photo-wall-grid');
  if (!grid) return;

  const cells = Array.from(grid.querySelectorAll<HTMLElement>('.photo-wall-cell'));
  if (cells.length === 0) return;

  cells.forEach((cell, idx) => {
    // Wipe reveal
    gsap.fromTo(
      cell,
      { clipPath: 'inset(100% 0% 0% 0%)', opacity: 0.6 },
      {
        clipPath: 'inset(0% 0% 0% 0%)',
        opacity: 1,
        duration: mobile ? 0.38 : 0.55,
        ease: 'power2.out',
        clearProps: 'clipPath,opacity',
        scrollTrigger: {
          trigger: cell,
          start: 'top 92%',
          once: true,
        },
      }
    );

    // Column speed differential
    const col = mobile ? idx % 2 : idx % 3;
    const offset = mobile ? (col === 0 ? -8 : 8) : col === 0 ? -18 : col === 2 ? 18 : 0;
    if (offset !== 0) {
      gsap.fromTo(
        cell,
        { y: -offset },
        {
          y: offset,
          ease: 'none',
          scrollTrigger: {
            trigger: grid,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      );
    }
  });
}

function setupHeadingLineReveals(mobile: boolean): void {
  const headings = gsap.utils.toArray<HTMLElement>(
    '.work-block-title, .page-title-lg, .home-about-name, .footer-huge'
  );

  headings.forEach((heading) => {
    if (heading.dataset.masked !== 'true') {
      const text = (heading.textContent || '').trim();
      if (!text) return;
      heading.dataset.masked = 'true';
      while (heading.firstChild) heading.removeChild(heading.firstChild);

      const words = text.split(/\s+/);
      words.forEach((word, i) => {
        const mask = document.createElement('span');
        mask.className = 'reveal-line-mask';
        const inner = document.createElement('span');
        inner.className = 'reveal-line-inner';
        inner.textContent = word;
        mask.appendChild(inner);
        heading.appendChild(mask);
        if (i < words.length - 1) {
          heading.appendChild(document.createTextNode(' '));
        }
      });
    }

    const inners = heading.querySelectorAll<HTMLElement>('.reveal-line-inner');
    if (inners.length === 0) return;

    gsap.from(inners, {
      yPercent: 105,
      opacity: 0,
      duration: mobile ? 0.38 : 0.52,
      stagger: mobile ? 0.04 : 0.06,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: heading,
        start: 'top 90%',
        once: true,
      },
    });
  });
}

function setupWorkBlockStacking(mobile: boolean): void {
  const blocks = gsap.utils.toArray<HTMLElement>('#work-blocks-list .work-block');
  if (blocks.length < 2) return;

  blocks.forEach((block, idx) => {
    block.style.zIndex = String(idx + 1);
    if (idx === blocks.length - 1) return;

    const nextBlock = blocks[idx + 1];
    gsap.to(block, {
      scale: mobile ? 0.98 : 0.95,
      opacity: mobile ? 0.78 : 0.6,
      ease: 'none',
      immediateRender: false,
      scrollTrigger: {
        trigger: nextBlock,
        start: 'top 85%',
        end: 'top 15%',
        scrub: true,
      },
    });
  });
}

function setupBeforeAfterDemo(mobile: boolean): void {
  const slider = document.getElementById('ba-slider');
  const beforeLayer = document.getElementById('ba-before-layer');
  const divider = document.getElementById('ba-divider');
  if (!slider || !beforeLayer || !divider) return;

  const initial = Number(slider.dataset.initialPos || '50');
  const basePos = Number.isFinite(initial) ? initial : 50;
  const proxy = { pct: basePos };

  const applyPos = () => {
    const clamped = Math.max(0, Math.min(100, proxy.pct));
    beforeLayer.style.clipPath = `inset(0 ${100 - clamped}% 0 0)`;
    divider.style.left = `${clamped}%`;
  };

  const demoTl = gsap.timeline({
    paused: true,
    scrollTrigger: {
      trigger: slider,
      start: 'top 80%',
      once: true,
      onEnter: () => demoTl.play(),
    },
  });

  const stepDur = mobile ? 0.32 : 0.42;
  demoTl
    .to(proxy, { pct: 30, duration: stepDur, ease: 'power2.inOut', onUpdate: applyPos })
    .to(proxy, { pct: 70, duration: stepDur * 1.3, ease: 'power2.inOut', onUpdate: applyPos })
    .to(proxy, { pct: basePos, duration: stepDur, ease: 'power2.inOut', onUpdate: applyPos });

  slider.addEventListener(
    'pointerdown',
    () => {
      demoTl.kill();
    },
    { once: true }
  );
}

export function initMotion(): void {
  destroyMotion();
  setupWorkNavbarObserver();

  if (prefersReducedMotion()) {
    return;
  }

  const mobile = isMobileViewport();

  lenisInstance = new Lenis({
    duration: mobile ? 0.75 : 1.0,
    smoothWheel: true,
  });

  lenisInstance.on('scroll', ScrollTrigger.update);

  tickerCallback = (time: number) => {
    lenisInstance?.raf(time * 1000);
  };
  gsap.ticker.add(tickerCallback);
  gsap.ticker.lagSmoothing(0);

  setupHeroScroll(mobile);
  setupPhotoWallEffects(mobile);
  setupHeadingLineReveals(mobile);
  setupWorkBlockStacking(mobile);
  setupBeforeAfterDemo(mobile);

  const cardTargets = gsap.utils.toArray<HTMLElement>(
    '.home-about-section, .masonry-item, .video-card, .reel-card, .service-card'
  );

  cardTargets.forEach((el) => {
    gsap.from(el, {
      y: mobile ? 12 : 20,
      opacity: 0,
      duration: mobile ? 0.32 : 0.42,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: el,
        start: 'top 90%',
        once: true,
      },
    });
  });

  ScrollTrigger.refresh();
}
