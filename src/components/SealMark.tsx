import { Guilloche } from "./Guilloche.js";

/**
 * Fixed seed for Credora's own mark (top bar + favicon). Chosen for a sparse drawing that stays
 * legible at 16–22px: two 9-lobe rosettes, two turns each (bytes 0/1, 4/5 set lobes and turns;
 * an odd byte 15 drops the third rosette).
 */
export const SEAL_SEED = "00008000000760200000000000000001";
/** Primary colour, as a literal so the standalone favicon SVG can use it. */
export const SEAL_COLOR = "#8FA6EA";

type SealMarkProps = {
  size?: number;
  className?: string;
  /** Explicit colour (for the favicon); defaults to the primary token via a class. */
  stroke?: string;
};

/** A tiny engraved rosette: the Credora seal. Decorative (aria-hidden). */
export function SealMark({ size = 22, className = "", stroke }: SealMarkProps): JSX.Element {
  return (
    <span className={`inline-flex shrink-0 ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      <Guilloche
        seed={SEAL_SEED}
        width={64}
        height={64}
        border={false}
        strokeClassName="stroke-intaglio"
        stroke={stroke}
        strokeWidth={1}
        strokeOpacity={0.95}
        maxSteps={900}
        className="size-full"
      />
    </span>
  );
}
