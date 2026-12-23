"use client";

import { usePathname } from "next/navigation";
import "./site-footer.css";
import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUp, Shuffle } from "lucide-react";
import { getLenis } from "./SmoothScroll";
import TransitionLink from "./TransitionLink";
import { useExperience } from "./ExperienceProvider";

// Project a ribbon of points onto a transparent canvas, without another WebGL context.
function Wave() {
  const surface = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const canvas = surface.current;
    const ctx = canvas?.getContext("2d");
    const footer = canvas?.parentElement;
    if (!canvas || !ctx || !footer) return;
    let dispose: (() => void) | undefined;
    let active = true;
    import("three").then(({ PerspectiveCamera, Vector3 }) => {
      if (!active) return;
      const camera = new PerspectiveCamera(38, 1, 0.1, 100);
      camera.position.z = 5;
      camera.updateMatrixWorld();
      const point = new Vector3();
      let width = 0, height = 0, raf = 0, phase = 0, previous = 0;
      let visible = false, pointer = 0, target = 0, intensity = 0, focus = 0;
      function render(now: number) {
        if (!visible || !width || !height) return;
        if (!reduced) raf = requestAnimationFrame(render);
        if (!reduced && now - previous < 30) return;
        phase += Math.min(.05, (now - previous) / 1000) * .62;
        previous = now;
        pointer += (target - pointer) * .13;
        intensity += (focus - intensity) * .1;
        const c = ctx!;
        c.clearRect(0, 0, width, height);
        const columns = Math.min(210, Math.ceil(width / 7));
        c.fillStyle = "#fff";
        for (let i = 0; i <= columns; i++) {
          const u = (i / columns - .5) * 2.65;
          const bump = Math.exp(-Math.pow((u - pointer) * 4.2, 2)) * intensity;
          for (let j = 0; j < 22; j++) {
            const v = j / 21;
            const z = (v - .5) * 1.65;
            const wave = Math.sin(5 * u + phase + v * 2) * .56
              + Math.cos(u * 3 - phase * .76 + v * 3.4) * .37 + bump * .64;
            point.set(u * 1.72 * camera.aspect, wave, z).project(camera);
            const size = .85 + v * .9;
            c.globalAlpha = .13 + v * .48 + bump * .24;
            c.fillRect((1 + point.x) * width / 2, (1 - point.y) * height / 2, size, size);
          }
        }
      }
      function resize() {
        width = canvas!.clientWidth;
        height = canvas!.clientHeight;
        const dpr = Math.min(2, window.devicePixelRatio);
        canvas!.width = width * dpr;
        canvas!.height = height * dpr;
        ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
        camera.aspect = width / Math.max(1, height);
        camera.updateProjectionMatrix();
        if (reduced) render(0);
      }
      function move(e: PointerEvent) {
        target = e.clientX / width * 2 - 1;
        focus = 1;
      }
      function leave() { focus = 0; }
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        cancelAnimationFrame(raf);
        if (visible) render(performance.now());
      });
      const ro = new ResizeObserver(resize);
      resize();
      observer.observe(footer);
      ro.observe(canvas);
      footer.addEventListener("pointermove", move);
      footer.addEventListener("pointerleave", leave);
      dispose = () => {
        cancelAnimationFrame(raf);
        observer.disconnect();
        ro.disconnect();
        footer.removeEventListener("pointermove", move);
        footer.removeEventListener("pointerleave", leave);
      };
    });
    return () => { active = false; dispose?.(); };
  }, [reduced]);
  return <canvas ref={surface} aria-hidden="true" />;
}

export default function SiteFooter() {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const { openRoulette } = useExperience();
  function toTop() {
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(0, { immediate: !!reduced, duration: 1.4 });
    else window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
  }

  return (
    <footer className="kobratEnd">
      <Wave />
      <nav aria-label="Footer">
        <div>
          {pathname !== "/" && <TransitionLink href="/">Home</TransitionLink>}
          {pathname !== "/members" && <TransitionLink href="/members">Members</TransitionLink>}
          {pathname !== "/gallery" && <TransitionLink href="/gallery">Gallery</TransitionLink>}
        </div>
        <button type="button" onClick={openRoulette}><Shuffle size={15} /> Random frame</button>
      </nav>
      <button className="lastWord" onClick={toTop} type="button" aria-label="Kobrat — return to top" data-cursor="BACK TO TOP">
        {"kobrat".split("").map((letter, i) => (
          <motion.span key={letter} aria-hidden="true"
            initial={reduced ? false : { y: "45%", opacity: 0, rotate: 6 }}
            whileInView={{ y: "0%", opacity: 1, rotate: 0 }}
            viewport={{ once: true, margin: "0px 0px 100px" }}
            transition={{ ease: [.18, .78, .2, 1], duration: .8, delay: .06 * i }}>
            <span>{letter}</span>
          </motion.span>
        ))}
      </button>
      <div className="credits">
        <span>© 2026 Kobrat</span>
        <button type="button" onClick={toTop}>Back to top <ArrowUp size={16} /></button>
      </div>
    </footer>
  );
}
