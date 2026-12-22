import gsap from 'gsap';
import { pauseSmoothScroll, resumeSmoothScroll } from './motion';

const INTRO_TIMINGS = {
  riseDuration: 1,
  risePause: 0.3,
  splitDuration: 0.5,
  photoDuration: 0.15,
  fadeToYellowDuration: 0.7,
  heroRiseDuration: 0.84,
};

const REDUCED_TIMINGS = {
  nameFadeIn: 0.8,
  nameHold: 0.4,
  nameFadeOut: 0.4,
  photoFadeIn: 0.6,
  photoHold: 0.6,
  fadeToYellow: 0.6,
  heroFadeIn: 0.6,
};

let activeTimeline: gsap.core.Timeline | null = null;
let hasNavigatedWithinSite = false;

export function markSiteNavigation(): void {
  hasNavigatedWithinSite = true;
}

export function shouldSkipIntroOnSwap(): boolean {
  return hasNavigatedWithinSite;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function lockScroll(): void {
  document.documentElement.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
  pauseSmoothScroll();
}

function unlockScroll(): void {
  document.documentElement.style.overflow = '';
  document.body.style.overflow = '';
  resumeSmoothScroll();
}

function preloadAllPhotos(preloader: HTMLElement): Promise<void> {
  const imgs = Array.from(preloader.querySelectorAll<HTMLImageElement>('img[data-preload-img]'));
  if (imgs.length === 0) return Promise.resolve();

  return Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          const src = img.getAttribute('src');
          if (!src) {
            resolve();
            return;
          }
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        })
    )
  ).then(() => undefined);
}

export function destroyIntro(): void {
  activeTimeline?.kill();
  activeTimeline = null;
  unlockScroll();
}

function splitHeroLetters(heroTitle: HTMLElement): {
  letters: HTMLElement[];
  shine: HTMLElement;
} {
  if (heroTitle.dataset.letterSplit !== 'true') {
    const text = (heroTitle.textContent || '').trim();
    heroTitle.dataset.letterSplit = 'true';
    while (heroTitle.firstChild) heroTitle.removeChild(heroTitle.firstChild);

    Array.from(text).forEach((char) => {
      const mask = document.createElement('span');
      mask.className = 'hero-letter-mask';
      const inner = document.createElement('span');
      inner.className = 'hero-letter-inner';
      inner.textContent = char === ' ' ? '\u00A0' : char;
      mask.appendChild(inner);
      heroTitle.appendChild(mask);
    });

    const shine = document.createElement('span');
    shine.className = 'hero-shine-sweep';
    shine.setAttribute('aria-hidden', 'true');
    heroTitle.appendChild(shine);
  }

  return {
    letters: Array.from(heroTitle.querySelectorAll<HTMLElement>('.hero-letter-inner')),
    shine: heroTitle.querySelector<HTMLElement>('.hero-shine-sweep')!,
  };
}

export async function initIntro(): Promise<void> {
  destroyIntro();

  const preloader = document.getElementById('preloader');
  const heroTitle = document.querySelector<HTMLElement>('.poster-hero-title');
  if (!preloader) return;

  if (hasNavigatedWithinSite) {
    preloader.classList.add('hidden');
    if (heroTitle) gsap.set(heroTitle, { y: 0, opacity: 1 });
    return;
  }

  lockScroll();

  const stage = preloader.querySelector<HTMLElement>('.preloader-stage');
  const leftWord = preloader.querySelector<HTMLElement>('.preloader-left');
  const rightWord = preloader.querySelector<HTMLElement>('.preloader-right');
  const frameBox = preloader.querySelector<HTMLElement>('.preloader-frame');
  const flashFrames = gsap.utils.toArray<HTMLElement>('.preloader-flash-frame', preloader);
  const skipBtn = document.getElementById('preloader-skip');

  let skipped = false;
  const skipIntro = () => {
    if (skipped) return;
    skipped = true;
    activeTimeline?.kill();
    activeTimeline = null;
    preloader.classList.add('hidden');
    if (heroTitle) gsap.set(heroTitle, { y: 0, opacity: 1 });
    unlockScroll();
  };

  skipBtn?.addEventListener('click', skipIntro, { once: true });

  await preloadAllPhotos(preloader);
  if (skipped || !document.body.contains(preloader)) return;

  const frameTargetWidth = Math.min(window.innerWidth * 0.38, 340);

  const tl = gsap.timeline({
    onComplete: () => {
      preloader.classList.add('hidden');
      unlockScroll();
    },
  });
  activeTimeline = tl;

  if (prefersReducedMotion()) {
    if (heroTitle) gsap.set(heroTitle, { y: 0, opacity: 0 });
    if (stage) gsap.set(stage, { y: 0, opacity: 0 });
    if (frameBox) gsap.set(frameBox, { width: 0, borderWidth: 0, opacity: 0 });

    // Fade in "RISHI'S POV"
    if (stage) {
      tl.to(stage, { opacity: 1, duration: REDUCED_TIMINGS.nameFadeIn, ease: 'power1.out' })
        .to({}, { duration: REDUCED_TIMINGS.nameHold });
    }

    // Fade to one photo (no sliding or splitting)
    if (leftWord && rightWord) {
      tl.to([leftWord, rightWord], {
        opacity: 0,
        duration: REDUCED_TIMINGS.nameFadeOut,
        ease: 'power1.out',
      }).set([leftWord, rightWord], { display: 'none' });
    }

    if (frameBox && flashFrames.length > 0) {
      tl.set(frameBox, { width: frameTargetWidth, borderWidth: 1, opacity: 0 })
        .set(flashFrames[0], { opacity: 1 })
        .to(frameBox, { opacity: 1, duration: REDUCED_TIMINGS.photoFadeIn, ease: 'power1.out' })
        .to({}, { duration: REDUCED_TIMINGS.photoHold });
    }

    // Fade to yellow "PORTFOLIO" screen
    tl.to(preloader, { opacity: 0, duration: REDUCED_TIMINGS.fadeToYellow, ease: 'power1.out' });
    if (heroTitle) {
      tl.to(heroTitle, { opacity: 1, duration: REDUCED_TIMINGS.heroFadeIn, ease: 'power1.out' });
    }
    return;
  }

  // Normal visitors: full intro
  const heroSplit = heroTitle ? splitHeroLetters(heroTitle) : null;
  if (heroSplit) {
    gsap.set(heroSplit.letters, { yPercent: 105, opacity: 0 });
    gsap.set(heroSplit.shine, { xPercent: -120, opacity: 0 });
  }

  // 1. Name rises (1s), pause (0.3s)
  if (stage) {
    tl.fromTo(
      stage,
      { y: 60, opacity: 0 },
      { y: 0, opacity: 1, duration: INTRO_TIMINGS.riseDuration, ease: 'power3.inOut' }
    ).to({}, { duration: INTRO_TIMINGS.risePause });
  }

  // 2. Name splits from middle, opening frame (0.5s)
  if (leftWord && rightWord && frameBox) {
    tl.addLabel('split')
      .to(
        leftWord,
        { marginRight: '0.35em', duration: INTRO_TIMINGS.splitDuration, ease: 'power3.inOut' },
        'split'
      )
      .to(
        rightWord,
        { marginLeft: '0.35em', duration: INTRO_TIMINGS.splitDuration, ease: 'power3.inOut' },
        'split'
      )
      .to(
        frameBox,
        {
          width: frameTargetWidth,
          borderWidth: 1,
          duration: INTRO_TIMINGS.splitDuration,
          ease: 'power3.inOut',
        },
        'split'
      );
  }

  // 3. 10 photos at 0.15s each (hard cuts)
  flashFrames.forEach((frame) => {
    tl.set(frame, { opacity: 1 })
      .to({}, { duration: INTRO_TIMINGS.photoDuration })
      .set(frame, { opacity: 0 });
  });

  // 4. Fade to yellow (0.7s)
  tl.addLabel('fadeYellow');
  if (stage) {
    tl.to(
      stage,
      {
        y: -40,
        opacity: 0,
        duration: INTRO_TIMINGS.fadeToYellowDuration,
        ease: 'power3.inOut',
      },
      'fadeYellow'
    );
  }
  tl.to(
    preloader,
    {
      opacity: 0,
      duration: INTRO_TIMINGS.fadeToYellowDuration,
      ease: 'power3.inOut',
    },
    'fadeYellow'
  );

  // 5. "PORTFOLIO" letters rise one by one (0.07s apart), then soft light shine sweeps across once
  if (heroSplit && heroSplit.letters.length > 0) {
    tl.to(heroSplit.letters, {
      yPercent: 0,
      opacity: 1,
      duration: INTRO_TIMINGS.heroRiseDuration,
      stagger: 0.07,
      ease: 'power3.inOut',
      clearProps: 'transform,opacity',
    }).fromTo(
      heroSplit.shine,
      { xPercent: -120, opacity: 0.85 },
      { xPercent: 120, opacity: 0, duration: 0.85, ease: 'power2.inOut' }
    );
  }
}
