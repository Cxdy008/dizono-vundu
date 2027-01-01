import { useEffect, useRef } from "react";
import { technologies } from "../content/site";
import { readToken, useReducedMotion } from "../hooks/motion";
import { useStrings } from "../i18n/language";

/**
 * Logos sliding slowly to the left without end; each is greyscale at the edges and
 * fully coloured at the centre (--c, set per frame from its distance to the centre).
 * The list is doubled, so wrapping at half the scroll width is seamless. Hover, focus or
 * a touch pause it; with reduced motion it stays still but can be scrolled by hand.
 */
export function TechStrip() {
  const t = useStrings();
  const windowRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const win = windowRef.current;
    if (!win) return;
    const logos = [...win.querySelectorAll<HTMLElement>(".tech-strip__logo")];
    const speed = reduced ? 0 : readToken("--marquee-speed");
    let paused = false, x = win.scrollLeft, last = performance.now(), frame = 0, resume = 0;

    const setPaused = (on: boolean) => () => { window.clearTimeout(resume); paused = on; x = win.scrollLeft; };
    const onEnter = setPaused(true), onLeave = setPaused(false);
    const onTouchEnd = () => { resume = window.setTimeout(setPaused(false), 1500); };
    win.addEventListener("pointerenter", onEnter);
    win.addEventListener("pointerleave", onLeave);
    win.addEventListener("focusin", onEnter);
    win.addEventListener("focusout", onLeave);
    win.addEventListener("touchstart", onEnter, { passive: true });
    win.addEventListener("touchend", onTouchEnd, { passive: true });

    const tick = (now: number) => {
      const half = win.scrollWidth / 2;
      if (!paused && speed > 0) {
        x += (speed * (now - last)) / 1000;
        if (x >= half) x -= half;
        win.scrollLeft = x;
      } else if (half > 0 && win.scrollLeft >= half) {
        win.scrollLeft -= half;
      }
      last = now;
      const box = win.getBoundingClientRect();
      const mid = box.left + box.width / 2, reach = box.width * 0.4;
      for (const logo of logos) {
        const r = logo.getBoundingClientRect();
        const d = Math.min(1, Math.abs(r.left + r.width / 2 - mid) / reach);
        logo.style.setProperty("--c", (1 - d * d * (3 - 2 * d)).toFixed(3));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(resume);
      win.removeEventListener("pointerenter", onEnter);
      win.removeEventListener("pointerleave", onLeave);
      win.removeEventListener("focusin", onEnter);
      win.removeEventListener("focusout", onLeave);
      win.removeEventListener("touchstart", onEnter);
      win.removeEventListener("touchend", onTouchEnd);
    };
  }, [reduced]);

  const group = (hidden: boolean) => (
    <li>
      <ul className="tech-strip__group" aria-hidden={hidden || undefined}>
        {technologies.map((tech) => (
          <li key={tech.name} className="tech-strip__logo">
            <img src={tech.logo} alt={hidden ? "" : tech.name} width={32} height={32} draggable={false} />
          </li>
        ))}
      </ul>
    </li>
  );

  return (
    <section className="tech-strip" aria-label={t.techStrip}>
      <div className="tech-strip__window" ref={windowRef} tabIndex={0}>
        <ul className="tech-strip__track">
          {group(false)}
          {group(true)}
        </ul>
      </div>
    </section>
  );
}
