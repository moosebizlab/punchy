"use client";
import { useEffect } from "react";

/**
 * Progressive motion layer: content is visible by default (works with scripting off).
 * JS opts the page into movement, reveals section parts as they scroll in, and drives
 * scroll-linked parallax on [data-parallax] wrappers. Transform + opacity only;
 * reduced-motion users never get the class, so there is nothing to undo.
 */
export function MotionLayer() {
  useEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.classList.add("js-motion");

    const targets = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    targets.forEach((el) => {
      const parent = el.parentElement;
      const siblings = parent ? [...parent.querySelectorAll<HTMLElement>(":scope > [data-reveal]")] : [];
      el.style.setProperty("--reveal-delay", `${Math.max(0, siblings.indexOf(el)) * 80}ms`);
    });

    // Scroll-linked parallax: one frame per scroll burst, only in-view elements.
    const layers = [...document.querySelectorAll<HTMLElement>("[data-parallax]")];
    let frame = 0;
    const applyParallax = () => {
      frame = 0;
      const vh = window.innerHeight;
      for (const el of layers) {
        const rect = el.getBoundingClientRect();
        if (rect.bottom < -vh * 0.3 || rect.top > vh * 1.3) continue;
        const speed = Number(el.dataset.parallaxSpeed ?? "0.15");
        const offset = (rect.top + rect.height / 2 - vh / 2) * speed;
        el.style.setProperty("--parallax-y", `${(-offset).toFixed(1)}px`);
      }
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(applyParallax); };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    if (layers.length) applyParallax();

    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("in-view"));
      return () => {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
        root.classList.remove("js-motion");
      };
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          observer.unobserve(entry.target);
        }
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    targets.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      root.classList.remove("js-motion");
    };
  }, []);
  return null;
}
