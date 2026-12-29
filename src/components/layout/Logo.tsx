import React, { useId } from "react";
import { Cinzel } from "next/font/google";

export const BIRO = "#0033CC";

const cinzel = Cinzel({ subsets: ["latin"], weight: ["700", "900"] });

// A blue rock: a broad, solid crag with a flat shaded face and a lit summit
const BASE = "M14.5 24H85.5V58C85.5 79 70.5 93 50 101.5C29.5 93 14.5 79 14.5 58Z"; // trims the foot of the crag
const CRAG = "M0 80L18 69L27 48L39 43L47 24L63 28L68 42L78 47L83 66L100 76V116H0Z";
const SHADE = "M47 24L63 28L68 42L78 47L83 66L100 76V116H51L60 82L51 66L57 47Z";
const LIT = "M39 43L47 24L57 47L43 57Z";
const ROCK_BOX = "14 23 72 80";

function MarkShapes() {
  const clip = useId();
  return (
    <>
      <clipPath id={clip}>
        <path d={BASE} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <path d={CRAG} fill={BIRO} />
        <path d={SHADE} fill="#001973" />
        <path d={LIT} fill="#3A66EA" />
      </g>
    </>
  );
}

function WordShapes({ color }: { color: string }) {
  return (
    <g className={cinzel.className} fill={color}>
      <text x="0" y="56" fontSize="58" fontWeight="900" textLength="370" lengthAdjust="spacingAndGlyphs">
        BLUE ROCK
      </text>
      <rect x="1" y="65" width="368" height="2.5" />
      <text x="1" y="89" fontSize="19" fontWeight="700" textLength="368" lengthAdjust="spacing">
        NATIONAL CREDIT UNION
      </text>
    </g>
  );
}

type Props = {
  className?: string;
  style?: React.CSSProperties;
  light?: boolean; // white lettering, for photos and dark backgrounds
};

const NAME = "Blue Rock National Credit Union";

export default function Logo({ className, style, light }: Props) {
  return (
    <svg viewBox="0 4 470 98" className={className} style={style} role="img" aria-label={NAME}>
      <svg x="0" y="7" width="83" height="92" viewBox={ROCK_BOX}>
        <MarkShapes />
      </svg>
      <g transform="translate(98 7)">
        <WordShapes color={light ? "#fff" : BIRO} />
      </g>
    </svg>
  );
}
