"use client";

import gsap from "gsap";
import { useLayoutEffect, useRef, type ReactNode } from "react";

export function HomeMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const motion = gsap.matchMedia();
    motion.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        gsap
          .timeline()
          .from("[data-hero-copy]", {
            y: 15,
            opacity: 0.48,
            duration: 0.54,
            stagger: 0.065,
            clearProps: "transform,opacity",
            ease: "power3.out",
          })
          .from(
            "[data-hero-image]",
            {
              scale: 1.07,
              opacity: 0.65,
              duration: 1.15,
              ease: "power2.out",
              clearProps: "transform,opacity",
            },
            0
          )
          .from(
            "[data-home-index]",
            {
              y: 10,
              opacity: 0,
              duration: 0.5,
              ease: "power2.out",
              clearProps: "transform,opacity",
            },
            0.32
          );
      },
      root
    );
    return () => motion.revert();
  }, []);

  return (
    <div ref={root} className="home-shell">
      {children}
    </div>
  );
}
