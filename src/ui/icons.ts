/** HoloRig's own line icons (24 x 24, currentColor). No brand marks. */
const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  cpu: svg('<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>'),
  cooler: svg('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="2"/><path d="M12 10c0-3 1.5-5 4-5M14 12c3 0 5 1.5 5 4M12 14c0 3-1.5 5-4 5M10 12c-3 0-5-1.5-5-4"/>'),
  motherboard: svg('<rect x="3" y="2.5" width="18" height="19" rx="2"/><rect x="7" y="6" width="5" height="5" rx="1"/><path d="M15 5v7M17.5 5v7M6 15h12M6 18h8"/>'),
  ram: svg('<path d="M3 7h18v8H3z"/><path d="M6 10h2v2H6zM10 10h2v2h-2zM14 10h2v2h-2z"/><path d="M5 15v3M8 15v3M11 15v3M14 15v3M17 15v3M19 15v3"/>'),
  gpu: svg('<rect x="2" y="6" width="20" height="11" rx="2"/><circle cx="8" cy="11.5" r="3"/><circle cx="16" cy="11.5" r="3"/><path d="M5 17v3M9 17v2M13 17v2"/>'),
  storage: svg('<rect x="2" y="8" width="20" height="8" rx="1.5"/><rect x="5" y="10" width="4" height="4" rx=".5"/><rect x="11" y="10" width="4" height="4" rx=".5"/><path d="M19 11v2"/>'),
  psu: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="10" cy="12" r="4"/><path d="M10 8v8M6 12h8M17 9v6"/><path d="M13 3l-2 3h3l-2 3" stroke-width="1.4"/>'),
  case: svg('<rect x="6" y="2" width="12" height="20" rx="2"/><circle cx="12" cy="8" r="2.5"/><circle cx="12" cy="15" r="2.5"/><path d="M9 19.5h6"/>'),
  fan: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.8"/><path d="M12 10.2C11 7 12 4.5 14.5 4M13.8 12.5c3 .6 5 2.3 5.2 4.8M10.8 13.4c-1.8 2.5-4.3 3.5-6.4 2.4"/>'),
  explode: svg('<path d="M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3 3M15.4 15.4l3 3M5.6 18.4l3-3M15.4 8.6l3-3"/>'),
  camera: svg('<path d="M3 8a2 2 0 0 1 2-2h3l1.5-2h5L16 6h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.5"/>'),
  assemble: svg('<path d="M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5"/>'),
  view: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  link: svg('<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>'),
  text: svg('<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>'),
  save: svg('<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>'),
  folder: svg('<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  back: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  check: svg('<path d="M4 12.5l5 5L20 6.5"/>'),
  error: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>'),
  warning: svg('<path d="M12 3l10 18H2z"/><path d="M12 10v4.5M12 17.5v.01"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>'),
  chevron: svg('<path d="M6 9l6 6 6-6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  sound: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  mute: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  external: svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  swap: svg('<path d="M4 8h13l-3-3M20 16H7l3 3"/>'),
} as const;

export type IconName = keyof typeof ICONS;
export const icon = (n: IconName) => ICONS[n];
