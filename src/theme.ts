import { get, ref } from 'firebase/database';
import { db } from './firebase';

export interface BlockColors {
  bg: string;
  text: string;
  accent: string;
}

export type ThemeBlockKey =
  | 'intro'
  | 'hero'
  | 'photoWall'
  | 'showreel'
  | 'featuredVideo'
  | 'reels'
  | 'beforeAfter'
  | 'about'
  | 'footer'
  | 'navbar'
  | 'buttons'
  | 'popup';

export interface ThemeSettings {
  fonts: {
    hero: string;
    headings: string;
    body: string;
  };
  blocks: Record<ThemeBlockKey, BlockColors>;
}

export const THEME_CACHE_KEY = 'rishi_theme_cache';

export const HERO_FONTS = [
  'Bebas Neue',
  'Anton',
  'Oswald',
  'Syne',
  'Fraunces',
  'Playfair Display',
] as const;

export const HEADING_FONTS = [
  'Anton',
  'Bebas Neue',
  'Oswald',
  'Syne',
  'Fraunces',
  'Playfair Display',
] as const;

export const BODY_FONTS = [
  'Space Grotesk',
  'DM Sans',
  'Inter',
  'Plus Jakarta Sans',
  'Work Sans',
] as const;

export const THEME_BLOCK_LABELS: Record<ThemeBlockKey, string> = {
  intro: 'Intro',
  hero: 'Hero',
  photoWall: 'Photo Wall',
  showreel: 'Work: Showreel',
  featuredVideo: 'Work: Featured Video',
  reels: 'Work: Reels',
  beforeAfter: 'Work: Before / After',
  about: 'About',
  footer: 'Footer',
  navbar: 'Navbar',
  buttons: 'Buttons',
  popup: 'Popup',
};

export const THEME_PRESETS: Record<string, ThemeSettings> = {
  Current: {
    fonts: { hero: 'Bebas Neue', headings: 'Anton', body: 'Space Grotesk' },
    blocks: {
      intro: { bg: '#0E0E0E', text: '#F5C518', accent: '#F2EDE4' },
      hero: { bg: '#F5C518', text: '#0E0E0E', accent: '#A4161A' },
      photoWall: { bg: '#0E0E0E', text: '#FFFFFF', accent: '#F5C518' },
      showreel: { bg: '#0E0E0E', text: '#FFFFFF', accent: '#F5C518' },
      featuredVideo: { bg: '#0E0E0E', text: '#FFFFFF', accent: '#F5C518' },
      reels: { bg: '#0E0E0E', text: '#FFFFFF', accent: '#F5C518' },
      beforeAfter: { bg: '#0E0E0E', text: '#FFFFFF', accent: '#F5C518' },
      about: { bg: '#F5C518', text: '#0E0E0E', accent: '#A4161A' },
      footer: { bg: '#F2EDE4', text: '#0E0E0E', accent: '#A4161A' },
      navbar: { bg: '#0E0E0E', text: '#F2EDE4', accent: '#F5C518' },
      buttons: { bg: '#A4161A', text: '#FFFFFF', accent: '#F5C518' },
      popup: { bg: '#0E0E0E', text: '#F5C518', accent: '#F2EDE4' },
    },
  },
  'Dark Cinema': {
    fonts: { hero: 'Bebas Neue', headings: 'Syne', body: 'DM Sans' },
    blocks: {
      intro: { bg: '#09090B', text: '#F5F2EB', accent: '#D99B43' },
      hero: { bg: '#111114', text: '#F5F2EB', accent: '#D99B43' },
      photoWall: { bg: '#09090B', text: '#F5F2EB', accent: '#D99B43' },
      showreel: { bg: '#111114', text: '#F5F2EB', accent: '#D99B43' },
      featuredVideo: { bg: '#111114', text: '#F5F2EB', accent: '#D99B43' },
      reels: { bg: '#111114', text: '#F5F2EB', accent: '#D99B43' },
      beforeAfter: { bg: '#111114', text: '#F5F2EB', accent: '#D99B43' },
      about: { bg: '#18181C', text: '#F5F2EB', accent: '#D99B43' },
      footer: { bg: '#09090B', text: '#F5F2EB', accent: '#D99B43' },
      navbar: { bg: '#09090B', text: '#F5F2EB', accent: '#D99B43' },
      buttons: { bg: '#D99B43', text: '#09090B', accent: '#F5F2EB' },
      popup: { bg: '#09090B', text: '#F5F2EB', accent: '#D99B43' },
    },
  },
  'Clean Light': {
    fonts: { hero: 'Oswald', headings: 'Fraunces', body: 'DM Sans' },
    blocks: {
      intro: { bg: '#FAF7F2', text: '#1F1D1B', accent: '#C2552D' },
      hero: { bg: '#FAF7F2', text: '#1F1D1B', accent: '#C2552D' },
      photoWall: { bg: '#F2ECE1', text: '#1F1D1B', accent: '#C2552D' },
      showreel: { bg: '#1F1D1B', text: '#FAF7F2', accent: '#C2552D' },
      featuredVideo: { bg: '#1F1D1B', text: '#FAF7F2', accent: '#C2552D' },
      reels: { bg: '#1F1D1B', text: '#FAF7F2', accent: '#C2552D' },
      beforeAfter: { bg: '#1F1D1B', text: '#FAF7F2', accent: '#C2552D' },
      about: { bg: '#F2ECE1', text: '#1F1D1B', accent: '#C2552D' },
      footer: { bg: '#FAF7F2', text: '#1F1D1B', accent: '#C2552D' },
      navbar: { bg: '#FAF7F2', text: '#1F1D1B', accent: '#C2552D' },
      buttons: { bg: '#C2552D', text: '#FAF7F2', accent: '#1F1D1B' },
      popup: { bg: '#1F1D1B', text: '#FAF7F2', accent: '#C2552D' },
    },
  },
  'Warm Film': {
    fonts: { hero: 'Bebas Neue', headings: 'Playfair Display', body: 'Work Sans' },
    blocks: {
      intro: { bg: '#1A1412', text: '#EFE6D5', accent: '#E09F3E' },
      hero: { bg: '#EFE6D5', text: '#1A1412', accent: '#9E2A2B' },
      photoWall: { bg: '#1A1412', text: '#EFE6D5', accent: '#E09F3E' },
      showreel: { bg: '#1A1412', text: '#EFE6D5', accent: '#E09F3E' },
      featuredVideo: { bg: '#1A1412', text: '#EFE6D5', accent: '#E09F3E' },
      reels: { bg: '#1A1412', text: '#EFE6D5', accent: '#E09F3E' },
      beforeAfter: { bg: '#1A1412', text: '#EFE6D5', accent: '#E09F3E' },
      about: { bg: '#E09F3E', text: '#1A1412', accent: '#9E2A2B' },
      footer: { bg: '#EFE6D5', text: '#1A1412', accent: '#9E2A2B' },
      navbar: { bg: '#1A1412', text: '#EFE6D5', accent: '#E09F3E' },
      buttons: { bg: '#9E2A2B', text: '#EFE6D5', accent: '#E09F3E' },
      popup: { bg: '#1A1412', text: '#EFE6D5', accent: '#E09F3E' },
    },
  },
};

export const DEFAULT_THEME: ThemeSettings = THEME_PRESETS.Current;

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

export function sanitizeTheme(raw: unknown): ThemeSettings {
  const def = DEFAULT_THEME;
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<ThemeSettings>;

  const heroFont = HERO_FONTS.includes(input.fonts?.hero as (typeof HERO_FONTS)[number])
    ? (input.fonts!.hero as string)
    : def.fonts.hero;
  const headingsFont = HEADING_FONTS.includes(
    input.fonts?.headings as (typeof HEADING_FONTS)[number]
  )
    ? (input.fonts!.headings as string)
    : def.fonts.headings;
  const bodyFont = BODY_FONTS.includes(input.fonts?.body as (typeof BODY_FONTS)[number])
    ? (input.fonts!.body as string)
    : def.fonts.body;

  const blocks = {} as Record<ThemeBlockKey, BlockColors>;
  (Object.keys(def.blocks) as ThemeBlockKey[]).forEach((key) => {
    const src = input.blocks?.[key];
    const fallback = def.blocks[key];
    blocks[key] = {
      bg: isValidHexColor(src?.bg) ? src!.bg.toUpperCase() : fallback.bg,
      text: isValidHexColor(src?.text) ? src!.text.toUpperCase() : fallback.text,
      accent: isValidHexColor(src?.accent) ? src!.accent.toUpperCase() : fallback.accent,
    };
  });

  return {
    fonts: { hero: heroFont, headings: headingsFont, body: bodyFont },
    blocks,
  };
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  if (!isValidHexColor(hexA) || !isValidHexColor(hexB)) return 21;
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function themeToCssVars(theme: ThemeSettings): Record<string, string> {
  return {
    '--font-hero': `'${theme.fonts.hero}', Impact, sans-serif`,
    '--font-display': `'${theme.fonts.headings}', Impact, sans-serif`,
    '--font-sans': `'${theme.fonts.body}', system-ui, -apple-system, sans-serif`,
    '--intro-bg': theme.blocks.intro.bg,
    '--intro-text': theme.blocks.intro.text,
    '--intro-accent': theme.blocks.intro.accent,
    '--hero-bg': theme.blocks.hero.bg,
    '--hero-text': theme.blocks.hero.text,
    '--hero-accent': theme.blocks.hero.accent,
    '--photowall-bg': theme.blocks.photoWall.bg,
    '--photowall-text': theme.blocks.photoWall.text,
    '--photowall-accent': theme.blocks.photoWall.accent,
    '--work-showreel-bg': theme.blocks.showreel.bg,
    '--work-showreel-text': theme.blocks.showreel.text,
    '--work-showreel-accent': theme.blocks.showreel.accent,
    '--work-featured-video-bg': theme.blocks.featuredVideo.bg,
    '--work-featured-video-text': theme.blocks.featuredVideo.text,
    '--work-featured-video-accent': theme.blocks.featuredVideo.accent,
    '--work-reels-bg': theme.blocks.reels.bg,
    '--work-reels-text': theme.blocks.reels.text,
    '--work-reels-accent': theme.blocks.reels.accent,
    '--work-before-after-bg': theme.blocks.beforeAfter.bg,
    '--work-before-after-text': theme.blocks.beforeAfter.text,
    '--work-before-after-accent': theme.blocks.beforeAfter.accent,
    '--about-bg': theme.blocks.about.bg,
    '--about-text': theme.blocks.about.text,
    '--about-accent': theme.blocks.about.accent,
    '--footer-bg': theme.blocks.footer.bg,
    '--footer-text': theme.blocks.footer.text,
    '--footer-accent': theme.blocks.footer.accent,
    '--nav-bg': theme.blocks.navbar.bg,
    '--nav-text': theme.blocks.navbar.text,
    '--nav-accent': theme.blocks.navbar.accent,
    '--btn-bg': theme.blocks.buttons.bg,
    '--btn-text': theme.blocks.buttons.text,
    '--btn-accent': theme.blocks.buttons.accent,
    '--modal-bg': theme.blocks.popup.bg,
    '--modal-text': theme.blocks.popup.text,
    '--modal-accent': theme.blocks.popup.accent,
  };
}

export function applyThemeToDocument(theme: ThemeSettings, persistCache = true): void {
  const vars = themeToCssVars(theme);
  const rootStyle = document.documentElement.style;
  Object.entries(vars).forEach(([k, v]) => {
    rootStyle.setProperty(k, v);
  });
  if (persistCache) {
    try {
      localStorage.setItem(THEME_CACHE_KEY, JSON.stringify(vars));
    } catch {}
  }
}

export async function fetchThemeFromDb(): Promise<ThemeSettings> {
  try {
    const snap = await get(ref(db, 'theme'));
    if (!snap.exists()) return DEFAULT_THEME;
    return sanitizeTheme(snap.val());
  } catch {
    return DEFAULT_THEME;
  }
}
