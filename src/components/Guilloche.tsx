import { useMemo } from "react";

/**
 * Deterministic engraving pattern derived from a hex seed (certificate hash or
 * tx hash). Pure: no randomness, no external libraries. Same seed, same SVG.
 */

type GuillocheProps = {
  seed: string;
  width?: number;
  height?: number;
  /** Draw the overlapping rosettes in the centre. */
  rosette?: boolean;
  /** Draw the thin wavy band around the edge. */
  border?: boolean;
  className?: string;
  /** Stroke colour class (Tailwind) or an explicit colour, e.g. for a standalone SVG favicon. */
  strokeClassName?: string;
  stroke?: string;
  strokeWidth?: number;
  strokeOpacity?: number;
  /** Cap on points per rosette; lower for tiny marks. Does not change the pattern's shape. */
  maxSteps?: number;
};

const PARAM_COUNT = 16;

/** Hex string -> bytes. Non-hex characters are ignored. */
function hexBytes(seed: string): number[] {
  const hex = seed.toLowerCase().replace(/[^0-9a-f]/g, "");
  const even = hex.length % 2 === 1 ? `${hex}0` : hex;
  const bytes: number[] = [];
  for (let i = 0; i < even.length; i += 2) bytes.push(parseInt(even.slice(i, i + 2), 16));
  return bytes;
}

/** Deterministic mix used only to extend seeds shorter than PARAM_COUNT bytes. */
function mixByte(bytes: number[], index: number): number {
  let h = (2166136261 ^ index) >>> 0;
  for (const b of bytes) {
    h ^= b;
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return h & 0xff;
}

/** Folds every seed byte into PARAM_COUNT parameter bytes, so the whole seed matters. */
function paramBytes(seed: string): number[] {
  const bytes = hexBytes(seed);
  const params = new Array<number>(PARAM_COUNT).fill(0);
  bytes.forEach((b, i) => {
    params[i % PARAM_COUNT] = (params[i % PARAM_COUNT] ?? 0) ^ b;
  });
  if (bytes.length < PARAM_COUNT) {
    for (let i = bytes.length; i < PARAM_COUNT; i++) params[i] = mixByte(bytes, i);
  }
  return params;
}

function gcd(a: number, b: number): number {
  let x = a;
  let y = b;
  while (y !== 0) [x, y] = [y, x % y];
  return x;
}

type Rosette = {
  kind: "hypo" | "epi";
  lobes: number; // fixed circle radius R (integer)
  turns: number; // rolling circle radius r (integer, coprime with R)
  penRatio: number; // pen distance d as a multiple of r
  rotation: number; // radians
  scale: number; // share of the available radius
};

function makeRosette(kind: Rosette["kind"], a: number, b: number, c: number, d: number, scale: number): Rosette {
  let lobes = 9 + (a % 22); // 9..30
  const turns = 2 + (b % 7); // 2..8
  while (gcd(lobes, turns) !== 1) lobes += 1;
  return {
    kind,
    lobes,
    turns,
    penRatio: 0.45 + (c / 255) * 1.25,
    rotation: (d / 256) * 2 * Math.PI,
    scale,
  };
}

function rosettePath(rosette: Rosette, cx: number, cy: number, radius: number, maxSteps = 3600): string {
  const R = rosette.lobes;
  const r = rosette.turns;
  const d = r * rosette.penRatio;
  const hypo = rosette.kind === "hypo";
  const base = hypo ? R - r : R + r;
  const k = base / r;
  const s = (radius * rosette.scale) / (base + d);
  const cos = Math.cos(rosette.rotation);
  const sin = Math.sin(rosette.rotation);
  const tMax = 2 * Math.PI * r; // closes after r turns because gcd(R, r) = 1
  const steps = Math.min(maxSteps, R * r * 16);

  const parts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * tMax;
    const x = hypo ? base * Math.cos(t) + d * Math.cos(k * t) : base * Math.cos(t) - d * Math.cos(k * t);
    const y = base * Math.sin(t) - d * Math.sin(k * t);
    const px = cx + (x * cos - y * sin) * s;
    const py = cy + (x * sin + y * cos) * s;
    parts.push(`${i === 0 ? "M" : "L"}${px.toFixed(2)} ${py.toFixed(2)}`);
  }
  return `${parts.join("")}Z`;
}

type Band = { inset: number; amplitude: number; wavelength: number; phase: number; strands: number };

function bandPaths(band: Band, width: number, height: number): string[] {
  const { inset, amplitude, wavelength, phase, strands } = band;
  const x0 = inset;
  const y0 = inset;
  const x1 = width - inset;
  const y1 = height - inset;
  const sides: [number, number, number, number][] = [
    [x0, y0, x1, y0],
    [x1, y0, x1, y1],
    [x1, y1, x0, y1],
    [x0, y1, x0, y0],
  ];

  const paths: string[] = [];
  for (let strand = 0; strand < strands; strand++) {
    const strandPhase = phase + (strand * 2 * Math.PI) / strands;
    const parts: string[] = [];
    sides.forEach(([ax, ay, bx, by], sideIndex) => {
      const length = Math.hypot(bx - ax, by - ay);
      if (length <= 0) return;
      const dx = (bx - ax) / length;
      const dy = (by - ay) / length;
      const waves = Math.max(1, Math.round(length / wavelength));
      const steps = Math.ceil(length / 1.5);
      for (let i = 0; i <= steps; i++) {
        const along = (i / steps) * length;
        // Taper to zero at the corners so the sides join cleanly.
        const taper = Math.min(1, along / wavelength, (length - along) / wavelength);
        const offset = amplitude * taper * Math.sin((2 * Math.PI * waves * along) / length + strandPhase);
        const px = ax + dx * along - dy * offset;
        const py = ay + dy * along + dx * offset;
        parts.push(`${sideIndex === 0 && i === 0 ? "M" : "L"}${px.toFixed(2)} ${py.toFixed(2)}`);
      }
    });
    paths.push(`${parts.join("")}Z`);
  }
  return paths;
}

function rectPath(inset: number, width: number, height: number): string {
  return `M${inset} ${inset}H${width - inset}V${height - inset}H${inset}Z`;
}

export function Guilloche({
  seed,
  width = 240,
  height = 240,
  rosette = true,
  border = true,
  className,
  strokeClassName = "stroke-intaglio",
  stroke,
  strokeWidth = 0.6,
  strokeOpacity = 0.35,
  maxSteps = 3600,
}: GuillocheProps): JSX.Element {
  const paths = useMemo(() => {
    const p = paramBytes(seed);
    const at = (i: number): number => p[i] ?? 0;
    const out: string[] = [];

    const amplitude = 2 + (at(14) % 3); // 2..4 px
    const band: Band = {
      inset: 9 + amplitude,
      amplitude,
      wavelength: 9 + (at(12) % 10), // 9..18 px
      phase: (at(13) / 256) * 2 * Math.PI,
      strands: 2 + ((at(15) >> 1) & 1), // 2 or 3
    };

    if (border) {
      out.push(...bandPaths(band, width, height));
      out.push(rectPath(band.inset - amplitude - 3, width, height));
      out.push(rectPath(band.inset + amplitude + 3, width, height));
    }

    if (rosette) {
      const margin = border ? band.inset + amplitude + 8 : 1;
      const radius = Math.max(0, Math.min(width, height) / 2 - margin);
      const rosettes = [
        makeRosette("hypo", at(0), at(1), at(2), at(3), 1),
        makeRosette("epi", at(4), at(5), at(6), at(7), 0.74),
      ];
      if (at(15) % 2 === 0) rosettes.push(makeRosette("hypo", at(8), at(9), at(10), at(11), 0.48));
      for (const r of rosettes) out.push(rosettePath(r, width / 2, height / 2, radius, maxSteps));
    }
    return out;
  }, [seed, width, height, rosette, border, maxSteps]);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <g
        fill="none"
        className={stroke ? undefined : strokeClassName}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeOpacity={strokeOpacity}
      >
        {paths.map((d, i) => (
          <path key={i} d={d} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}
