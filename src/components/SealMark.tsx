import { Guilloche } from "./Guilloche.js";

/**
 * Fixed seed for Credora's own mark (top bar + favicon). Chosen for a sparse drawing that stays
 * legible at 16–22px: two 9-lobe rosettes, two turns each (bytes 0/1, 4/5 set lobes and turns;
 * an odd byte 15 drops the third rosette).
 */
export const SEAL_SEED = "00008000000760200000000000000001";
/** Violet-on-black (the seal sits on a black square), as literals for the standalone favicon SVG. */
export const SEAL_COLOR = "#A78BFA";
export const SEAL_BACKGROUND = "#0C0A14";

type SealMarkProps = {
  size?: number;
  className?: string;
};

/** The Credora mark: a violet engraved seal on a black rounded square. Decorative (aria-hidden). */
export function SealMark({ size = 24, className = "" }: SealMarkProps): JSX.Element {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-seal-bg ${className}`}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.22) }}
      aria-hidden="true"
    >
      <Guilloche
        seed={SEAL_SEED}
        width={64}
        height={64}
        border={false}
        strokeClassName="stroke-violet-on-black"
        strokeWidth={1}
        strokeOpacity={1}
        maxSteps={900}
        className="size-[78%]"
      />
    </span>
  );
}
