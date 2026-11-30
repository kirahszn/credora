import { useEffect, useState } from "react";

/**
 * The id of the section currently in view: the last of `ids` whose top has scrolled past
 * `offset` px from the top of the viewport (the sticky bar plus a little). At the very bottom of
 * the page the last section wins, so a short final section can still become active.
 * Returns null above the first section, or when `enabled` is false.
 */
export function useScrollSpy(ids: readonly string[], offset: number, enabled: boolean): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join(",");

  useEffect(() => {
    if (!enabled) {
      setActive(null);
      return;
    }
    let frame = 0;
    const update = (): void => {
      frame = 0;
      let current: string | null = null;
      let last: string | null = null;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        last = id;
        if (el.getBoundingClientRect().top - offset <= 0) current = id;
      }
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atBottom && current !== null) current = last;
      setActive(current);
    };
    const onScroll = (): void => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, offset, enabled]);

  return active;
}
