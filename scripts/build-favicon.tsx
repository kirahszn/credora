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
import { SEAL_COLOR, SEAL_SEED } from "../src/components/SealMark.js";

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
  // Keep only the drawing; the outer <svg> is replaced with one that has a dark tile behind it.
  .replace(/^<svg[^>]*>/, "")
  .replace(/<\/svg>$/, "");

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
  `<rect width="64" height="64" rx="14" fill="#121B26"/>${inner}</svg>\n`;

const root = fileURLToPath(new URL("..", import.meta.url));
mkdirSync(`${root}public`, { recursive: true });
writeFileSync(`${root}public/favicon.svg`, svg);
console.log(`wrote public/favicon.svg (${svg.length} bytes)`);
