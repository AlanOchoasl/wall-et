const PATHS = {
  home: "M4 4h16v16H4zM11 4v16M11 11h9",
  services: "M6 3l2 1.5L10 3l2 1.5L14 3l2 1.5L18 3v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21zM9 9h6M9 13h6",
  investments: "M3 14l5-6 4 4 4-7 4 3M18.5 18.5L21 21M19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  split: "M12 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM3 19c0-3 2.5-5 6-5s6 2 6 5M15 5.2a3 3 0 0 1 0 5.6M17.5 14.5c2 .7 3.5 2.3 3.5 4.5",
  panel: "M4 4h16v16H4zM15 4v16",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
  sound: "M4 10v4h3l5 4V6l-5 4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11",
  muted: "M4 10v4h3l5 4V6l-5 4zM16 10l4 4M20 10l-4 4",
  minimize: "M6 12h12",
  maximize: "M6.5 6.5h11v11h-11z",
  unmaximize: "M6 9h9v9H6zM9 9V6h9v9h-3",
  close: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  arrow: "M4 12h16M14 6l6 6-6 6",
  movements: "M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4",
  income: "M17 7L7 17M7 9v8h8",
  expense: "M7 17L17 7M9 7h8v8",
  eye: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  eyeOff: "M3 3l18 18M10.6 6.1A9.9 9.9 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.6 6.6C3.7 8.4 2 12 2 12s3.5 6 10 6c1.8 0 3.3-.4 4.6-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
  portfolio: "M3 7h18v13H3zM8 7V4h8v3M3 12h18",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  copy: "M9 9h10v10H9zM5 15V5h10",
  check: "M5 12.5l4.5 4.5L19 7.5",
  chevronLeft: "M15 6l-6 6 6 6",
  chevronRight: "M9 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
  edit: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  freeze: "M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5",
  restore: "M5 12a7 7 0 1 0 2.5-5.4M5 4v4h4",
  trash: "M5 7h14M10 4h4M7 7l1 13h8l1-13M10 11v5M14 11v5",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
