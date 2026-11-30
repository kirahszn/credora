/**
 * Writes public/favicon.svg from the same Guilloche rosette as the top-bar SealMark,
 * so the favicon and the in-app mark are always the same drawing.
 * Run: pnpm exec tsx scripts/build-favicon.tsx
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Guilloche } from "../src/components/Guilloche.js";
import { SEAL_BACKGROUND, SEAL_COLOR, SEAL_SEED } from "../src/components/SealMark.js";

const inner = renderToStaticMarkup(
  createElement(Guilloche, {
    seed: SEAL_SEED,
    width: 64,
    height: 64,
    border: false,
    stroke: SEAL_COLOR,
    strokeWidth: 1.2,
    strokeOpacity: 1,
    maxSteps: 900,
  }),
)
  // Keep only the drawing; the outer <svg> is replaced with one that has the black tile behind it.
  .replace(/^<svg[^>]*>/, "")
  .replace(/<\/svg>$/, "");

// Same proportions as <SealMark>: seal at 78% of the tile, centred; tile radius 22% of its size.
const scale = 0.78;
const offset = ((1 - scale) * 64) / 2;
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
  `<rect width="64" height="64" rx="14" fill="${SEAL_BACKGROUND}"/>` +
  `<g transform="translate(${offset} ${offset}) scale(${scale})">${inner}</g></svg>\n`;

const root = fileURLToPath(new URL("..", import.meta.url));
mkdirSync(`${root}public`, { recursive: true });
writeFileSync(`${root}public/favicon.svg`, svg);
console.log(`wrote public/favicon.svg (${svg.length} bytes)`);
