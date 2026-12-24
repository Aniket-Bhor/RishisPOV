export type AdminSectionSlug =
  | 'opening'
  | 'welcome'
  | 'photos'
  | 'showreel'
  | 'videos'
  | 'reels'
  | 'before-after'
  | 'about'
  | 'contact'
  | 'menu'
  | 'theme'
  | 'account';

export interface AdminSectionMeta {
  slug: AdminSectionSlug;
  group: 'HOME PAGE' | 'MY WORK' | 'INFO' | 'SETTINGS';
  label: string;
  title: string;
  hint: string;
  hasSaveBar: boolean;
}

export const ADMIN_SECTIONS: AdminSectionMeta[] = [
  {
    slug: 'opening',
    group: 'HOME PAGE',
    label: 'Opening Animation',
    title: 'Opening Animation',
    hint: 'Edit the opening text, Skip button, and flashing photos.',
    hasSaveBar: true,
  },
  {
    slug: 'welcome',
    group: 'HOME PAGE',
    label: 'Welcome Screen',
    title: 'Welcome Screen',
    hint: 'Edit the large title shown on the yellow welcome screen.',
    hasSaveBar: true,
  },
  {
    slug: 'photos',
    group: 'HOME PAGE',
    label: 'Photo Grid',
    title: 'Photo Grid',
    hint: 'Manage the home photo wall and the Photography gallery.',
    hasSaveBar: true,
  },
  {
    slug: 'showreel',
    group: 'MY WORK',
    label: 'Showreel',
    title: 'Showreel & Highlights',
    hint: 'Manage the stacked highlight cards on the home page.',
    hasSaveBar: true,
  },
  {
    slug: 'videos',
    group: 'MY WORK',
    label: 'Videos',
    title: 'Videos',
    hint: 'Add or edit full-length videos from a link or uploaded file.',
    hasSaveBar: true,
  },
  {
    slug: 'reels',
    group: 'MY WORK',
    label: 'Reels',
    title: 'Reels',
    hint: 'Add or edit vertical short videos.',
    hasSaveBar: true,
  },
  {
    slug: 'before-after',
    group: 'MY WORK',
    label: 'Before & After',
    title: 'Before & After',
    hint: 'Set the raw and edited photos for the comparison slider.',
    hasSaveBar: true,
  },
  {
    slug: 'about',
    group: 'INFO',
    label: 'About Me & Services',
    title: 'About Me & Services',
    hint: 'Edit your portrait, bio, quick details, and service cards.',
    hasSaveBar: true,
  },
  {
    slug: 'contact',
    group: 'INFO',
    label: 'Footer',
    title: 'Footer',
    hint: 'Edit footer heading, WhatsApp number, Instagram link, and bottom link cards.',
    hasSaveBar: true,
  },
  {
    slug: 'menu',
    group: 'INFO',
    label: 'Menu & Page Titles',
    title: 'Menu & Page Titles',
    hint: 'Edit top menu links and headings for other pages.',
    hasSaveBar: true,
  },
  {
    slug: 'theme',
    group: 'SETTINGS',
    label: 'Colors & Fonts',
    title: 'Colors & Fonts',
    hint: 'Pick a preset or customize colors and fonts for your site.',
    hasSaveBar: true,
  },
  {
    slug: 'account',
    group: 'SETTINGS',
    label: 'Login Details',
    title: 'Login Details',
    hint: 'Change your admin username or password.',
    hasSaveBar: false,
  },
];

export const ADMIN_GROUPS: Array<AdminSectionMeta['group']> = [
  'HOME PAGE',
  'MY WORK',
  'INFO',
  'SETTINGS',
];
