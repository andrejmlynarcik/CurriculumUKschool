import type { ReactNode } from "react";

interface SubjectLook {
  /** Soft background, readable under dark text. */
  background: string;
  art: ReactNode;
}

const ink = "#17171b";

const scales = (
  <>
    <ellipse cx="75" cy="136" rx="52" ry="8" fill="#b9b9ee" />
    <rect x="70" y="42" width="10" height="88" rx="4" fill="#2f5d50" />
    <rect x="46" y="124" width="58" height="12" rx="6" fill="#2f5d50" />
    <rect x="18" y="38" width="114" height="9" rx="4.5" fill={ink} />
    <circle cx="75" cy="42" r="9" fill="#f5cc73" />
    <path
      d="M30 46L12 86h36zM120 46l-18 40h36z"
      fill="none"
      stroke={ink}
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path
      d="M8 86h44a22 16 0 0 1-44 0zM98 86h44a22 16 0 0 1-44 0z"
      fill="#e08a3c"
    />
    <rect x="14" y="66" width="19" height="19" rx="4" fill="#5b5bd6" />
    <path
      d="M19 71l9 9M28 71l-9 9"
      stroke="#fff"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="41" cy="78" r="7" fill="#fff" />
    <circle cx="110" cy="78" r="7" fill="#fff" />
    <circle cx="125" cy="78" r="7" fill="#fff" />
    <circle cx="117.5" cy="66" r="7" fill="#fff" />
  </>
);

const book = (
  <>
    <ellipse cx="75" cy="134" rx="62" ry="8" fill="#f0cf8e" />
    <path
      d="M75 62C58 48 34 46 14 50v74c20-4 44-2 61 10 17-12 41-14 61-10V50c-20-4-44-2-61 12z"
      fill="#2f5d50"
    />
    <path
      d="M75 58C60 46 40 43 22 46v70c18-3 38 0 53 10 15-10 35-13 53-10V46c-18-3-38 0-53 12z"
      fill="#fff8ea"
      stroke={ink}
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path
      d="M75 58v68M33 62c11-1 22 1 31 6M33 78c11-1 22 1 31 6M33 94c11-1 22 1 31 6M86 100c9-5 20-7 31-6"
      fill="none"
      stroke="#c9b88f"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <g transform="rotate(28 104 60)">
      <rect x="97" y="14" width="14" height="60" fill="#f2a488" />
      <rect x="97" y="8" width="14" height="9" rx="3" fill="#5b5bd6" />
      <path d="M97 74l7 18 7-18z" fill="#ffe9cf" />
      <path d="M101.500 85.500L104 92l2.500-6.500z" fill={ink} />
    </g>
  </>
);

const plant = (
  <>
    <ellipse cx="75" cy="136" rx="46" ry="8" fill="#8cc7a6" />
    <path
      d="M75 98C74 78 76 60 75 38"
      fill="none"
      stroke="#2f5d50"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path d="M75 80C50 84 32 70 28 46c26-2 44 10 47 34z" fill="#3f9a6c" />
    <path d="M75 64c2-26 20-42 46-42 2 26-16 44-46 42z" fill="#2f7d57" />
    <path
      d="M75 80C62 72 48 60 38 53M75 64c12-10 24-22 36-32"
      fill="none"
      stroke="#cfebdb"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <path d="M46 100h58l-7 36H53z" fill="#e08a3c" />
    <rect x="41" y="92" width="68" height="13" rx="5" fill="#c86f25" />
  </>
);

const flask = (
  <>
    <ellipse cx="75" cy="136" rx="52" ry="8" fill="#eeb7a3" />
    <path
      d="M62 26h26v36l32 58a10 10 0 0 1-9 14H39a10 10 0 0 1-9-14l32-58z"
      fill="#fff"
      stroke={ink}
      strokeWidth="4"
      strokeLinejoin="round"
    />
    <path
      d="M49 92h52l16 29a7 7 0 0 1-6 11H39a7 7 0 0 1-6-11z"
      fill="#5b5bd6"
    />
    <rect x="55" y="18" width="40" height="12" rx="6" fill={ink} />
    <circle cx="66" cy="116" r="6" fill="#fff" />
    <circle cx="90" cy="107" r="4" fill="#fff" />
    <circle cx="106" cy="40" r="6" fill="#f5cc73" />
    <circle cx="118" cy="22" r="4" fill="#5b5bd6" />
  </>
);

const planet = (
  <>
    <path
      d="M118 16l4 11 11 4-11 4-4 11-4-11-11-4 11-4zM24 104l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"
      fill={ink}
    />
    <circle cx="75" cy="80" r="38" fill="#f2a488" />
    <path
      d="M39 68a38 38 0 0 0 66 34"
      fill="none"
      stroke="#e0805f"
      strokeWidth="9"
    />
    <ellipse
      cx="75"
      cy="80"
      rx="64"
      ry="17"
      transform="rotate(-20 75 80)"
      fill="none"
      stroke={ink}
      strokeWidth="5"
    />
    <circle cx="30" cy="34" r="8" fill="#5b5bd6" />
  </>
);

const looks: Record<string, SubjectLook> = {
  mathematics: { background: "bg-[#dcdcfa]", art: scales },
  english: { background: "bg-[#fce8c3]", art: book },
  biology: { background: "bg-[#bde3ce]", art: plant },
  chemistry: { background: "bg-[#fbddd2]", art: flask },
  physics: { background: "bg-[#d3eaf6]", art: planet },
};

/** The card colour of a subject; plain for one without a look yet. */
export function subjectBackground(subjectId: string): string {
  return looks[subjectId]?.background ?? "bg-zinc-200";
}

/** A drawing for the subject. Decoration only: the subject is named. */
export function SubjectArt({
  subjectId,
  className = "",
}: {
  subjectId: string;
  className?: string;
}) {
  const look = looks[subjectId];
  if (!look) return null;
  return (
    <svg aria-hidden="true" viewBox="0 0 150 150" className={className}>
      {look.art}
    </svg>
  );
}
