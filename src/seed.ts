export interface SeedMediaItem {
  id: string;
  image: string;
  title?: string;
  category?: string;
  aspectClass?: string;
  hidden?: boolean;
}

export interface SeedVideoItem {
  id: string;
  title: string;
  category: string;
  duration?: string;
  thumbnail: string;
  videoUrl: string;
  hidden?: boolean;
}

export interface SeedWorkBlock {
  id: string;
  title: string;
  cardTitle: string;
  cardMeta: string;
  isVideo: boolean;
  isVertical?: boolean;
  videoUrl: string;
  image: string;
  viewMoreLabel: string;
  viewMoreHref: string;
  hidden?: boolean;
}

export interface ServiceItemData {
  id: string;
  title: string;
  description: string;
  hidden?: boolean;
}

export interface FooterCellData {
  label: string;
  sublabel: string;
  href: string;
  external?: boolean;
}

export interface NavLinkData {
  label: string;
  href: string;
}

export interface AboutDetailData {
  label: string;
  value: string;
}

export interface ContentData {
  introPhotos: SeedMediaItem[];
  photoWall: SeedMediaItem[];
  workBlocks: SeedWorkBlock[];
  photography: SeedMediaItem[];
  videos: SeedVideoItem[];
  reels: SeedVideoItem[];
  beforeAfter: {
    beforeImage: string;
    afterImage: string;
    hidden?: boolean;
  };
  about: {
    portraitImage: string;
    hidden?: boolean;
    name?: string;
    role?: string;
    quote?: string;
    details?: AboutDetailData[];
    pageHeading?: string;
    pageSubheading?: string;
    bio?: string;
    ctaLabel?: string;
    ctaHref?: string;
  };
  visibility?: {
    intro?: boolean;
    hero?: boolean;
    photoWall?: boolean;
    showreel?: boolean;
    videos?: boolean;
    reels?: boolean;
    beforeAfter?: boolean;
    about?: boolean;
    services?: boolean;
    contact?: boolean;
    footer?: boolean;
    navbar?: boolean;
  };
  intro?: {
    leftText?: string;
    rightText?: string;
    skipLabel?: string;
  };
  hero?: {
    heading?: string;
  };
  services?: {
    heading?: string;
    subheading?: string;
    items?: ServiceItemData[];
  };
  contact?: {
    pageTitle?: string;
    heading?: string;
    subheading?: string;
    whatsappLabel?: string;
    whatsappHref?: string;
    instagramLabel?: string;
    instagramHref?: string;
  };
  footer?: {
    heading?: string;
    copyright?: string;
    cells?: FooterCellData[];
  };
  navbar?: {
    brandName?: string;
    links?: NavLinkData[];
  };
  pages?: {
    photography?: {
      pageTitle?: string;
      heading?: string;
      subheading?: string;
      filters?: string[];
    };
    videos?: {
      pageTitle?: string;
      heading?: string;
      subheading?: string;
      reelsHeading?: string;
      reelsSubheading?: string;
    };
    editing?: {
      pageTitle?: string;
      heading?: string;
      subheading?: string;
      beforeLabel?: string;
      afterLabel?: string;
    };
  };
}

export const sampleSeedContent: ContentData = {
  introPhotos: [
    { id: 'intro-1', image: 'https://picsum.photos/id/1015/800/600', hidden: false },
    { id: 'intro-2', image: 'https://picsum.photos/id/1018/800/600', hidden: false },
    { id: 'intro-3', image: 'https://picsum.photos/id/1025/800/600', hidden: false },
    { id: 'intro-4', image: 'https://picsum.photos/id/1035/800/600', hidden: false },
    { id: 'intro-5', image: 'https://picsum.photos/id/1039/800/600', hidden: false },
    { id: 'intro-6', image: 'https://picsum.photos/id/1043/800/600', hidden: false },
    { id: 'intro-7', image: 'https://picsum.photos/id/1050/800/600', hidden: false },
    { id: 'intro-8', image: 'https://picsum.photos/id/1060/800/600', hidden: false },
    { id: 'intro-9', image: 'https://picsum.photos/id/1069/800/600', hidden: false },
    { id: 'intro-10', image: 'https://picsum.photos/id/1074/800/600', hidden: false },
  ],
  photoWall: [
    { id: 'pw-1', image: 'https://picsum.photos/id/1011/800/600', hidden: false },
    { id: 'pw-2', image: 'https://picsum.photos/id/1012/800/600', hidden: false },
    { id: 'pw-3', image: 'https://picsum.photos/id/1016/800/600', hidden: false },
    { id: 'pw-4', image: 'https://picsum.photos/id/1019/800/600', hidden: false },
    { id: 'pw-5', image: 'https://picsum.photos/id/1020/800/600', hidden: false },
    { id: 'pw-6', image: 'https://picsum.photos/id/1024/800/600', hidden: false },
    { id: 'pw-7', image: 'https://picsum.photos/id/1027/800/600', hidden: false },
    { id: 'pw-8', image: 'https://picsum.photos/id/1029/800/600', hidden: false },
    { id: 'pw-9', image: 'https://picsum.photos/id/1033/800/600', hidden: false },
    { id: 'pw-10', image: 'https://picsum.photos/id/1036/800/600', hidden: false },
    { id: 'pw-11', image: 'https://picsum.photos/id/1040/800/600', hidden: false },
    { id: 'pw-12', image: 'https://picsum.photos/id/1041/800/600', hidden: false },
    { id: 'pw-13', image: 'https://picsum.photos/id/1044/800/600', hidden: false },
    { id: 'pw-14', image: 'https://picsum.photos/id/1047/800/600', hidden: false },
    { id: 'pw-15', image: 'https://picsum.photos/id/1049/800/600', hidden: false },
    { id: 'pw-16', image: 'https://picsum.photos/id/1051/800/600', hidden: false },
    { id: 'pw-17', image: 'https://picsum.photos/id/1055/800/600', hidden: false },
    { id: 'pw-18', image: 'https://picsum.photos/id/1057/800/600', hidden: false },
  ],
  workBlocks: [
    {
      id: 'showreel',
      title: 'SHOWREEL',
      cardTitle: "2026 DIRECTOR'S CUT",
      cardMeta: '01:30 · 4K CINEMA',
      isVideo: true,
      isVertical: false,
      videoUrl: 'https://www.youtube.com/watch?v=ScMzIvxBSi4',
      image: 'https://picsum.photos/id/1031/1280/720',
      viewMoreLabel: 'VIEW MORE',
      viewMoreHref: '/videos',
      hidden: false,
    },
    {
      id: 'featured-video',
      title: 'FEATURED VIDEO',
      cardTitle: 'AARAV & MEERA — WEDDING FILM',
      cardMeta: '04:18 · WEDDING',
      isVideo: true,
      isVertical: false,
      videoUrl: 'https://vimeo.com/76979871',
      image: 'https://picsum.photos/id/1059/1280/720',
      viewMoreLabel: 'VIEW MORE',
      viewMoreHref: '/videos',
      hidden: false,
    },
    {
      id: 'reels',
      title: 'REELS',
      cardTitle: 'SANGEET TRANSITIONS — 9:16',
      cardMeta: '00:38 · VERTICAL CUT',
      isVideo: true,
      isVertical: true,
      videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      image: 'https://picsum.photos/id/1062/1280/720',
      viewMoreLabel: 'VIEW MORE',
      viewMoreHref: '/videos#reels',
      hidden: false,
    },
    {
      id: 'before-after',
      title: 'BEFORE / AFTER',
      cardTitle: 'RAW LOG VS. FINAL GRADE',
      cardMeta: 'COLOR GRADING · DAVINCI',
      isVideo: false,
      isVertical: false,
      videoUrl: '',
      image: 'https://picsum.photos/id/1067/1280/720',
      viewMoreLabel: 'VIEW MORE',
      viewMoreHref: '/editing',
      hidden: false,
    },
  ],
  photography: [
    {
      id: 'photo-1',
      title: 'Golden Hour Vows',
      category: 'Wedding',
      aspectClass: 'aspect-3-4',
      image: 'https://picsum.photos/id/1011/900/1200',
      hidden: false,
    },
    {
      id: 'photo-2',
      title: 'Studio Chiaroscuro',
      category: 'Portrait',
      aspectClass: 'aspect-4-5',
      image: 'https://picsum.photos/id/1027/960/1200',
      hidden: false,
    },
    {
      id: 'photo-3',
      title: 'Stage Lights & Crowd',
      category: 'Events',
      aspectClass: 'aspect-4-3',
      image: 'https://picsum.photos/id/1040/1200/900',
      hidden: false,
    },
    {
      id: 'photo-4',
      title: 'Reception Walk',
      category: 'Wedding',
      aspectClass: 'aspect-square',
      image: 'https://picsum.photos/id/1047/1000/1000',
      hidden: false,
    },
    {
      id: 'photo-5',
      title: 'Amber Rim Light',
      category: 'Portrait',
      aspectClass: 'aspect-3-4',
      image: 'https://picsum.photos/id/1066/900/1200',
      hidden: false,
    },
    {
      id: 'photo-6',
      title: 'Afterhours Keynote',
      category: 'Events',
      aspectClass: 'aspect-4-5',
      image: 'https://picsum.photos/id/1076/960/1200',
      hidden: false,
    },
  ],
  videos: [
    {
      id: 'video-1',
      title: 'Aarav & Meera — Wedding Film',
      category: 'Wedding Film',
      duration: '04:18',
      thumbnail: 'https://picsum.photos/id/1059/1280/720',
      videoUrl: 'https://www.youtube.com/watch?v=ScMzIvxBSi4',
      hidden: false,
    },
    {
      id: 'video-2',
      title: 'Monsoon Brand Campaign',
      category: 'Commercial',
      duration: '01:45',
      thumbnail: 'https://picsum.photos/id/1031/1280/720',
      videoUrl: 'https://vimeo.com/76979871',
      hidden: false,
    },
    {
      id: 'video-3',
      title: 'Echoes Live — Aftermovie',
      category: 'Event',
      duration: '02:50',
      thumbnail: 'https://picsum.photos/id/1067/1280/720',
      videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      hidden: false,
    },
  ],
  reels: [
    {
      id: 'reel-1',
      title: 'Sangeet Transitions',
      category: 'Wedding',
      thumbnail: 'https://picsum.photos/id/1012/720/1280',
      videoUrl: 'https://www.youtube.com/watch?v=ScMzIvxBSi4',
      hidden: false,
    },
    {
      id: 'reel-2',
      title: 'Golden Hour Portrait Walk',
      category: 'Portrait',
      thumbnail: 'https://picsum.photos/id/1027/720/1280',
      videoUrl: 'https://vimeo.com/76979871',
      hidden: false,
    },
    {
      id: 'reel-3',
      title: 'Backstage Energy',
      category: 'Events',
      thumbnail: 'https://picsum.photos/id/1040/720/1280',
      videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      hidden: false,
    },
    {
      id: 'reel-4',
      title: 'Cafe Editorial Cut',
      category: 'Commercial',
      thumbnail: 'https://picsum.photos/id/1060/720/1280',
      videoUrl: 'https://www.youtube.com/watch?v=ScMzIvxBSi4',
      hidden: false,
    },
    {
      id: 'reel-5',
      title: 'Midnight Reception',
      category: 'Wedding',
      thumbnail: 'https://picsum.photos/id/1069/720/1280',
      videoUrl: 'https://vimeo.com/76979871',
      hidden: false,
    },
  ],
  beforeAfter: {
    beforeImage: 'https://picsum.photos/id/1018/1400/900?grayscale',
    afterImage: 'https://picsum.photos/id/1018/1400/900',
    hidden: false,
  },
  about: {
    portraitImage: 'https://picsum.photos/id/1005/900/1125',
    hidden: false,
  },
};
