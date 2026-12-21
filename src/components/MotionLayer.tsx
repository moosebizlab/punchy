"use client";
import { useEffect } from "react";

/**
 * Progressive motion layer: content is visible by default (works with scripting off).
 * JS opts the page into movement, then reveals section parts as they scroll in.
 * Transform + opacity only; reduced-motion users never get the class.
 */
export function MotionLayer() {
  useEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.classList.add("js-motion");
    const targets = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    targets.forEach((el, i) => {
      const parent = el.parentElement;
      const siblings = parent ? [...parent.querySelectorAll<HTMLElement>(":scope > [data-reveal]")] : [];
      const order = Math.max(0, siblings.indexOf(el));
      el.style.setProperty("--reveal-delay", `${order * 80}ms`);
      void i;
    });
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("in-view"));
      return;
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
    return () => { observer.disconnect(); root.classList.remove("js-motion"); };
  }, []);
  return null;
}
