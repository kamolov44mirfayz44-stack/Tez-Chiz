import type { CSSProperties, ReactNode } from "react";

interface DoodleItem {
  id: string;
  className: string;
  style: CSSProperties;
  content: ReactNode;
}

const STROKE = "#18181b";

const DOODLES: DoodleItem[] = [
  {
    id: "sun",
    className: "top-10 left-[6%] w-20 h-20 md:w-28 md:h-28",
    style: { "--doodle-rot": "-8deg", animationDelay: "0s" } as CSSProperties,
    content: (
      <svg viewBox="0 0 100 100" fill="none" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="50" cy="50" r="21" />
        <path d="M50 10v12M50 78v12M10 50h12M78 50h12M22 22l9 9M69 69l9 9M78 22l-9 9M31 69l-9 9" />
      </svg>
    ),
  },
  {
    id: "house",
    className: "bottom-12 left-[7%] w-20 h-20 md:w-28 md:h-28",
    style: { "--doodle-rot": "6deg", animationDelay: "0.9s" } as CSSProperties,
    content: (
      <svg viewBox="0 0 100 100" fill="none" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 48L50 18l34 30" />
        <path d="M24 44v38h52V44" />
        <path d="M42 82V60h16v22" />
        <rect x="61" y="54" width="10" height="10" rx="1" />
      </svg>
    ),
  },
  {
    id: "rocket",
    className: "top-14 right-[7%] w-20 h-20 md:w-28 md:h-28",
    style: { "--doodle-rot": "14deg", animationDelay: "0.4s" } as CSSProperties,
    content: (
      <svg viewBox="0 0 100 100" fill="none" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M50 12c14 14 20 34 20 52H30c0-18 6-38 20-52Z" />
        <circle cx="50" cy="44" r="7" />
        <path d="M30 52l-12 16h12M70 52l12 16H70M42 66l8 20 8-20" />
      </svg>
    ),
  },
  {
    id: "cat",
    className: "bottom-10 right-[8%] w-20 h-20 md:w-28 md:h-28",
    style: { "--doodle-rot": "-6deg", animationDelay: "1.4s" } as CSSProperties,
    content: (
      <svg viewBox="0 0 100 100" fill="none" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 44l4-24 16 14h16l16-14 4 24c2 22-8 38-28 38S20 66 22 44Z" />
        <circle cx="39" cy="52" r="2.8" fill={STROKE} stroke="none" />
        <circle cx="61" cy="52" r="2.8" fill={STROKE} stroke="none" />
        <path d="M46 61l4 4 4-4M14 54l16 3M16 64l14-2M86 54l-16 3M84 64l-14-2" />
      </svg>
    ),
  },
  {
    id: "cloud",
    className: "top-[42%] left-[3%] w-20 h-14 hidden lg:block",
    style: { "--doodle-rot": "-4deg", animationDelay: "1.8s" } as CSSProperties,
    content: (
      <svg viewBox="0 0 120 72" fill="none" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M26 56h64a16 16 0 0 0 3-31.7A24 24 0 0 0 46 21a18 18 0 0 0-20 35Z" />
      </svg>
    ),
  },
  {
    id: "star",
    className: "top-[45%] right-[4%] w-16 h-16 hidden lg:block",
    style: { "--doodle-rot": "11deg", animationDelay: "0.7s" } as CSSProperties,
    content: (
      <svg viewBox="0 0 100 100" fill="none" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M50 12l11.5 24.5L88 40 68.5 58.5 73.5 85 50 72 26.5 85l5-26.5L12 40l26.5-3.5Z" />
      </svg>
    ),
  },
  {
    id: "bicycle",
    className: "top-8 left-[32%] w-20 h-14 hidden xl:block opacity-75",
    style: { "--doodle-rot": "-5deg", animationDelay: "2.1s" } as CSSProperties,
    content: (
      <svg viewBox="0 0 120 72" fill="none" stroke={STROKE} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="28" cy="48" r="15" />
        <circle cx="92" cy="48" r="15" />
        <path d="M28 48l24-22h24l16 22M52 26l10 22H28M76 26l4-10h10M46 20h14" />
      </svg>
    ),
  },
  {
    id: "flower",
    className: "bottom-8 right-[31%] w-16 h-16 hidden xl:block opacity-75",
    style: { "--doodle-rot": "9deg", animationDelay: "1.2s" } as CSSProperties,
    content: (
      <svg viewBox="0 0 100 100" fill="none" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="50" cy="34" r="9" />
        <path d="M50 25c-8-14 8-14 0 0ZM59 34c14-8 14 8 0 0ZM50 43c8 14-8 14 0 0ZM41 34c-14 8-14-8 0 0ZM50 48v38M50 70c12-10 20-4 20-4s-8 10-20 4Z" />
      </svg>
    ),
  },
];

export function DoodleBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden select-none">
      {DOODLES.map((doodle) => (
        <div
          key={doodle.id}
          className={`absolute doodle-float opacity-85 ${doodle.className}`}
          style={doodle.style}
        >
          {doodle.content}
        </div>
      ))}
    </div>
  );
}
