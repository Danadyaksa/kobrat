"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import IrisCarousel from "./IrisCarousel";
import { getLenis } from "./SmoothScroll";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface HeroProps {
  introComplete: boolean;
  showSingleCard?: boolean;
  isBursting?: boolean;
}

const HEADLINE = "We're kobrat, 8 minds on one wavelength creating intuitive digital experiences.";

export default function Hero({
  introComplete,
  showSingleCard = false,
  isBursting = false,
}: HeroProps) {
  const containerRef = useRef<HTMLElement>(null);
  const copyScrollRef = useRef<HTMLDivElement>(null);
  const arrowLinkRef = useRef<HTMLAnchorElement>(null);
  const playReveal = useRef(!introComplete);
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const title = heading.current;
    const arrow = arrowLinkRef.current;
    if (!introComplete || !title || !arrow || !playReveal.current ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const words = Array.from(title.querySelectorAll<HTMLElement>("[data-word]"));
    const ctx = gsap.context(() => {
      const tl = gsap.timeline();
      // Only the leading edge scrambles. The real words reserve their final widths.
      words.forEach((word, index) => {
        const original = word.textContent ?? "";
        const state = { amount: 0 };
        tl.fromTo(word, { opacity: 0, y: 8, filter: "blur(5px)" },
          { opacity: 1, y: 0, filter: "blur(0px)", duration: .32, ease: "power2.out" },
          index * .125);
        tl.to(state, {
          amount: 1, duration: .36, ease: "none",
          snap: { amount: .125 },
          onUpdate() {
            const count = Math.floor(state.amount * original.length);
            word.dataset.glyph = original.slice(0, count) +
              original.slice(count).replace(/[a-z]/gi, () =>
                String.fromCharCode(97 + Math.floor(Math.random() * 26)));
          },
          onComplete() { word.removeAttribute("data-glyph"); },
        }, index * .125);
      });
      tl.fromTo(arrow, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: .4 });
    }, title);
    return () => {
      ctx.revert();
      words.forEach(word => word.removeAttribute("data-glyph"));
    };
  }, [introComplete]);

  // Scroll-scrubbed center copy recession as the 3D Iris ring tilts flat & opens outward
  useEffect(() => {
    const section = containerRef.current;
    const copyEl = copyScrollRef.current;
    const arrowEl = arrowLinkRef.current;
    if (!section || !copyEl) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        copyEl,
        { scale: 1, y: 0, opacity: 1 },
        {
          scale: 0.86,
          y: -38,
          opacity: 0,
          ease: "power2.inOut",
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: () => `+=${Math.round(window.innerHeight * 0.42)}`,
            scrub: 0.25,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              if (arrowEl) {
                arrowEl.style.pointerEvents =
                  self.progress > 0.25 ? "none" : "auto";
              }
            },
          },
        }
      );
    }, section);

    return () => ctx.revert();
  }, []);

  const handleScrollToGallery = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const lenis = getLenis();
    if (lenis) {
      e.preventDefault();
      lenis.scrollTo("#gallery", { duration: 1.4 });
    }
  };

  return (
    <section
      ref={containerRef}
      id="home"
      className="relative w-full h-[146dvh] select-none bg-transparent z-[30] pointer-events-none"
    >
      <div className="sticky top-0 w-full h-dvh flex items-center justify-center px-[3vw] pt-[52px] pb-[60px] overflow-x-clip">
        {/* 3D Rotating Iris Carousel with Burst Expansion & Scroll-Scrubbed Orbital Halo */}
        <IrisCarousel showSingleCard={showSingleCard} isBursting={isBursting} />

        {/* Center Copy Block */}
        <div
          className="heroCopy relative z-40 pointer-events-none flex flex-col items-center text-center"
          inert={!introComplete}
          style={{ visibility: introComplete ? "visible" : "hidden" }}
        >
          <div
            ref={copyScrollRef}
            className="flex flex-col items-center text-center gap-3 will-change-transform"
          >
            {/* Display Title */}
            <h1 ref={heading} aria-label={HEADLINE} className="leading-[1.32] tracking-[-0.03em] text-[#0c0c0c] font-normal select-none">
              {HEADLINE.split(" ").map((word, index) => (
                <span key={word} aria-hidden="true">
                  {index > 0 && " "}
                  <span data-word="" className={word === "kobrat," ? "font-wordmark text-[1.24em] leading-[1.2]" : undefined}>
                    {word}
                  </span>
                </span>
              ))}
            </h1>

            {/* Scroll indicator pixel arrow */}
            <div className="mt-2 z-50">
              <a
                ref={arrowLinkRef}
                href="#gallery"
                onClick={handleScrollToGallery}
                aria-label="Scroll down to gallery"
                className="pointer-events-auto w-8 h-8 flex items-center justify-center text-[#0c0c0c] hover:opacity-60 hover:translate-y-1 transition-[transform,opacity] duration-200 cursor-pointer"
              >
                <svg
                  viewBox="0 0 9 9"
                  fill="currentColor"
                  shapeRendering="crispEdges"
                  className="w-[16px] h-[16px]"
                >
                  <path d="M4 0h1v1h-1zM4 1h1v1h-1zM4 2h1v1h-1zM0 3h1v1h-1zM4 3h1v1h-1zM8 3h1v1h-1zM0 4h2v1h-2zM4 4h1v1h-1zM7 4h2v1h-2zM1 5h2v1h-2zM4 5h1v1h-1zM6 5h2v1h-2zM2 6h5v1h-5zM3 7h3v1h-3zM4 8h1v1h-1z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
