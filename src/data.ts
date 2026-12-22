export interface NavLink {
  label: string;
  href: string;
}

export interface PhotoItem {
  id: string;
  title: string;
  category: string;
  aspectClass: string;
  image: string;
  gradient: string;
}

export interface VideoItem {
  id: string;
  title: string;
  category: string;
  duration?: string;
  thumbnail: string;
  gradient: string;
  videoUrl: string;
}

export interface WorkBlock {
  id: string;
  enabled: boolean;
  title: string;
  viewMoreLabel: string;
  viewMoreHref: string;
  cardTitle: string;
  cardMeta: string;
  isVideo: boolean;
  videoUrl?: string;
  isVertical?: boolean;
  image: string;
  gradient: string;
}

export interface AboutDetail {
  label: string;
  value: string;
}

export interface FooterCell {
  label: string;
  sublabel: string;
  href: string;
  external?: boolean;
}

export interface ServiceItem {
  id: string;
  title: string;
  description: string;
}

export interface PortfolioData {
  meta: {
    titleSuffix: string;
    description: string;
  };
  brand: {
    name: string;
  };
  sections: {
    preloader: boolean;
    hero: boolean;
    photoWall: boolean;
    workBlocks: boolean;
    about: boolean;
    footer: boolean;
  };
  preloader: {
    leftText: string;
    rightText: string;
    skipLabel: string;
    flashFrames: Array<{
      image: string;
    }>;
  };
  nav: {
    menuAriaLabel: string;
    links: NavLink[];
  };
  hero: {
    heading: string;
  };
  photoWall: {
    items: Array<{
      id: string;
      image: string;
      gradient: string;
    }>;
  };
  workBlocks: {
    showreel: WorkBlock;
    featuredVideo: WorkBlock;
    reels: WorkBlock;
    beforeAfter: WorkBlock;
  };
  homeAbout: {
    portraitImage: string;
    portraitGradient: string;
    name: string;
    role: string;
    quote: string;
    details: AboutDetail[];
  };
  footer: {
    heading: string;
    copyright: string;
    cells: FooterCell[];
  };
  photography: {
    pageTitle: string;
    heading: string;
    subheading: string;
    filters: string[];
    items: PhotoItem[];
  };
  videos: {
    pageTitle: string;
    heading: string;
    subheading: string;
    items: VideoItem[];
  };
  reels: {
    heading: string;
    subheading: string;
    items: VideoItem[];
  };
  videoModal: {
    closeAriaLabel: string;
  };
  beforeAfter: {
    pageTitle: string;
    heading: string;
    subheading: string;
    beforeLabel: string;
    afterLabel: string;
    beforeImage: string;
    afterImage: string;
    beforeGradient: string;
    afterGradient: string;
    initialPosition: number;
  };
  about: {
    pageTitle: string;
    heading: string;
    subheading: string;
    bio: string;
    image: string;
    gradient: string;
    ctaLabel: string;
    ctaHref: string;
  };
  services: {
    heading: string;
    subheading: string;
    items: ServiceItem[];
  };
  contact: {
    pageTitle: string;
    heading: string;
    subheading: string;
    whatsapp: {
      label: string;
      href: string;
    };
    instagram: {
      label: string;
      href: string;
    };
  };
}

export const portfolioData: PortfolioData = {
  meta: {
    titleSuffix: "Rishi's POV",
    description: "Photography, Videography, Editing, and Reels by Rishi's POV.",
  },
  brand: {
    name: "RISHI'S POV",
  },
  sections: {
    preloader: true,
    hero: true,
    photoWall: true,
    workBlocks: true,
    about: true,
    footer: true,
  },
  preloader: {
    leftText: "RISHI'S",
    rightText: "POV",
    skipLabel: "SKIP",
    flashFrames: [],
  },
  nav: {
    menuAriaLabel: "Toggle menu",
    links: [
      { label: "HOME", href: "/" },
      { label: "PHOTOGRAPHY", href: "/photography" },
      { label: "VIDEOS", href: "/videos" },
      { label: "EDITING", href: "/editing" },
      { label: "ABOUT", href: "/about" },
      { label: "CONTACT", href: "/contact" },
    ],
  },
  hero: {
    heading: "PORTFOLIO",
  },
  photoWall: {
    items: [],
  },
  workBlocks: {
    showreel: {
      id: "showreel",
      enabled: true,
      title: "SHOWREEL",
      viewMoreLabel: "VIEW MORE",
      viewMoreHref: "/videos",
      cardTitle: "",
      cardMeta: "",
      isVideo: true,
      videoUrl: "",
      isVertical: false,
      image: "",
      gradient: "",
    },
    featuredVideo: {
      id: "featured-video",
      enabled: true,
      title: "FEATURED VIDEO",
      viewMoreLabel: "VIEW MORE",
      viewMoreHref: "/videos",
      cardTitle: "",
      cardMeta: "",
      isVideo: true,
      videoUrl: "",
      isVertical: false,
      image: "",
      gradient: "",
    },
    reels: {
      id: "reels",
      enabled: true,
      title: "REELS",
      viewMoreLabel: "VIEW MORE",
      viewMoreHref: "/videos#reels",
      cardTitle: "",
      cardMeta: "",
      isVideo: true,
      videoUrl: "",
      isVertical: true,
      image: "",
      gradient: "",
    },
    beforeAfter: {
      id: "before-after",
      enabled: true,
      title: "BEFORE / AFTER",
      viewMoreLabel: "VIEW MORE",
      viewMoreHref: "/editing",
      cardTitle: "",
      cardMeta: "",
      isVideo: false,
      image: "",
      gradient: "",
    },
  },
  homeAbout: {
    portraitImage: "",
    portraitGradient: "",
    name: "RISHI",
    role: "PHOTOGRAPHER · VIDEO EDITOR",
    quote: "“EVERY FRAME IS A DECISION BETWEEN WHAT TO SHOW AND WHAT TO FEEL.”",
    details: [
      { label: "BASED IN", value: "MUMBAI, INDIA" },
      { label: "FOCUS", value: "WEDDINGS · EVENTS · REELS" },
      { label: "GEAR", value: "SONY FX3 · DAVINCI RESOLVE" },
    ],
  },
  footer: {
    heading: "LET'S MAKE SOMETHING.",
    copyright: "© 2026 RISHI'S POV",
    cells: [
      { label: "PHOTOGRAPHY", sublabel: "STILL FRAMES", href: "/photography" },
      { label: "VIDEOS & REELS", sublabel: "MOTION CUTS", href: "/videos" },
      { label: "WHATSAPP", sublabel: "DIRECT CHAT", href: "https://wa.me/0000000000", external: true },
      { label: "INSTAGRAM", sublabel: "@RISHISPOV", href: "https://instagram.com/yourhandle", external: true },
    ],
  },
  photography: {
    pageTitle: "PHOTOGRAPHY",
    heading: "PHOTOGRAPHY",
    subheading: "SELECTED FRAMES ACROSS WEDDINGS, PORTRAITS, AND LIVE EVENTS.",
    filters: ["All", "Wedding", "Portrait", "Events"],
    items: [],
  },
  videos: {
    pageTitle: "VIDEOS & REELS",
    heading: "VIDEOS",
    subheading: "LONG-FORM FILMS, WEDDING HIGHLIGHTS, AND COMMERCIAL EDITS.",
    items: [],
  },
  reels: {
    heading: "REELS",
    subheading: "VERTICAL 9:16 STORIES CUT FOR RHYTHM, PACING, AND MOTION.",
    items: [],
  },
  videoModal: {
    closeAriaLabel: "Close video player",
  },
  beforeAfter: {
    pageTitle: "EDITING",
    heading: "BEFORE / AFTER",
    subheading: "DRAG THE SLIDER TO COMPARE THE UNGRADED RAW FRAME WITH THE FINAL COLOR GRADE.",
    beforeLabel: "RAW",
    afterLabel: "EDITED",
    beforeImage: "",
    afterImage: "",
    beforeGradient: "",
    afterGradient: "",
    initialPosition: 50,
  },
  about: {
    pageTitle: "ABOUT",
    heading: "ABOUT",
    subheading: "VISUAL STORYTELLER BEHIND THE LENS AND TIMELINE.",
    bio: "I'm Rishi — a photographer and video editor crafting bold, atmospheric visuals for weddings, portraits, brands, and live events. From capturing fleeting natural light on set to shaping pacing and color in the edit suite, every frame is built to hit hard and age well.",
    image: "",
    gradient: "linear-gradient(180deg, #4A4A4A 0%, #1F1F1F 60%, #0E0E0E 100%)",
    ctaLabel: "WORK TOGETHER",
    ctaHref: "/contact",
  },
  services: {
    heading: "SERVICES",
    subheading: "END-TO-END VISUAL PRODUCTION FROM SHOOT DAY TO FINAL DELIVERY.",
    items: [
      {
        id: "service-1",
        title: "PHOTOGRAPHY",
        description:
          "Editorial portraits, intimate weddings, and candid event coverage with bold contrast and natural light.",
      },
      {
        id: "service-2",
        title: "VIDEOGRAPHY",
        description:
          "Cinematic 4K multi-cam filming for wedding stories, brand campaigns, and live performances.",
      },
      {
        id: "service-3",
        title: "EDITING",
        description:
          "Narrative assembly, sound design, and filmic color grading tailored for long-form storytelling.",
      },
      {
        id: "service-4",
        title: "REELS",
        description:
          "High-retention vertical 9:16 cuts engineered for social pacing, beat-syncing, and visual hooks.",
      },
    ],
  },
  contact: {
    pageTitle: "CONTACT",
    heading: "GET IN TOUCH",
    subheading: "AVAILABLE FOR WEDDINGS, PORTRAITS, COMMERCIAL SHOOTS, AND EVENT COVERAGE.",
    whatsapp: {
      label: "WHATSAPP",
      href: "https://wa.me/0000000000",
    },
    instagram: {
      label: "INSTAGRAM",
      href: "https://instagram.com/yourhandle",
    },
  },
};
