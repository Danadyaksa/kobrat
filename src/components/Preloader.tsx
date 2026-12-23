"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { usePageTransition } from "./PageTransition";
import { getLenis } from "./SmoothScroll";

type Props = { onPhase: (phase: "portrait" | "orbit") => void };

export default function Preloader({ onPhase }: Props) {
  const { setIntroSeen } = usePageTransition();
  const veil = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const info = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const logo = mark.current;
    const counter = info.current?.querySelector("span");
    const target = document.querySelector<HTMLElement>("header .wordmark-link");
    if (!logo || !counter || !target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIntroSeen(true);
      return;
    }

    const letters = Array.from(logo.children) as HTMLElement[];
    const progress = { value: 0 };
    let tick = -1;
    const finish = () => setIntroSeen(true);
    const fallback = window.setTimeout(finish, 7500);
    // SmoothScroll is mounted by a parent, after the child effects.
    let lenis: ReturnType<typeof getLenis> = null;
    const lock = requestAnimationFrame(() => {
      lenis = getLenis();
      lenis?.stop();
    });

    const ctx = gsap.context(() => {
      const tl = gsap.timeline();
      tl.to(progress, {
        value: 100, duration: 2.25, ease: "power1.inOut",
        onUpdate() {
          const value = Math.floor(progress.value);
          counter.textContent = value + "%";
          // Keep each character in its final slot as the glyphs resolve left to right.
          const frame = Math.floor(tl.time() * 13);
          if (frame === tick && value < 100) return;
          tick = frame;
          letters.forEach((letter, i) => {
            if (value >= (i + 1) * 100 / letters.length) {
              letter.removeAttribute("data-glyph");
            } else {
              letter.dataset.glyph = String.fromCharCode(97 + Math.floor(Math.random() * 26));
            }
          });
        },
      });
      tl.to(logo, {
        y: () => {
          const rect = target.getBoundingClientRect();
          return rect.top + rect.height / 2 - window.innerHeight / 2;
        },
        scale: () => parseFloat(getComputedStyle(target).fontSize) / parseFloat(getComputedStyle(logo).fontSize),
        duration: .68, ease: "expo.inOut",
      }, "+=.16");
      tl.call(() => onPhase("portrait"), [], "<.28");
      tl.to(info.current, { opacity: 0, duration: .38 }, "+=.28");
      tl.addLabel("spread");
      tl.call(() => onPhase("orbit"), [], "spread");
      tl.to(veil.current, { opacity: 0, duration: .92, ease: "sine.inOut" }, "spread");
      tl.to(logo, { color: "#0c0c0c", duration: .54 }, "spread+=.28");
      tl.call(finish, [], "spread+=1.22");
    });

    return () => {
      cancelAnimationFrame(lock);
      window.clearTimeout(fallback);
      lenis?.start();
      ctx.revert();
    };
  }, [onPhase, setIntroSeen]);

  return (
    <>
      <div ref={veil} aria-hidden="true" className="motion-reduce:hidden fixed inset-0 z-40 bg-[#0c0c0c]" />
      <div aria-hidden="true" className="motion-reduce:hidden fixed inset-0 z-[60] flex items-center justify-center text-white select-none">
        <div ref={info} className="absolute inset-x-[3vw] flex justify-between font-mono text-[10px] sm:text-[11px] uppercase tabular-nums">
          <div className="hidden sm:block">8 minds</div>
          <span className="ml-auto">0%</span>
        </div>
        <div ref={mark} className="introLogo flex font-wordmark leading-none">
          {"kobrat".split("").map(letter => <span key={letter} data-glyph={letter}>{letter}</span>)}
        </div>
      </div>
    </>
  );
}
