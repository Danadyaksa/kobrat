"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import TransitionLink from "./TransitionLink";
import gsap from "gsap";
import { Member, members, getMemberSlug } from "@/data/members";
import MemberCard from "./MemberCard";
import { getLenis } from "./SmoothScroll";

interface IrisCarouselProps {
  showSingleCard?: boolean;
  isBursting?: boolean;
}

const IrisCarousel = memo(function IrisCarousel({
  showSingleCard = false,
  isBursting = false,
}: IrisCarouselProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [memberList, setMemberList] = useState<Member[]>(members);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [featuredIndex, setFeaturedIndex] = useState<number>(0);

  // Sync with live database from /api/members
  useEffect(() => {
    fetch("/api/members")
      .then((res) => {
        if (res.ok) return res.json();
        throw new Error("Failed");
      })
      .then((data: Member[]) => {
        if (Array.isArray(data) && data.length > 0) {
          setMemberList(data);
        }
      })
      .catch(() => {});
  }, []);

  const stateRef = useRef({
    currentRot: 0,
    targetRot: 0,
    mouseTarget: 0,
    isHovered: false,
    rx: 580,
    ry: 185,
    rz: 130,
    portraitScale: 1.55,
    burstProgress: isBursting ? 1 : 0,
    singleCardScale: showSingleCard ? 1 : 0,
    featuredIndex: 0,
    scrollMorph: 0,
    prefersReducedMotion: false,
    // Reactive Scroll & Dynamic Physics (matches ellioteriksson.com)
    scrollBoost: 0,
    wheelVelocity: 0,
    isDragging: false,
    dragStartX: 0,
    lastDragX: 0,
    lastDragTime: 0,
    dragVelocity: 0,
    dragDistance: 0,
  });

  // Pick random member photo for the initial preloader card on every refresh
  useEffect(() => {
    const randomIndex = Math.floor(Math.random() * members.length);
    setFeaturedIndex(randomIndex);
    stateRef.current.featuredIndex = randomIndex;
    stateRef.current.prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const vh = window.innerHeight || 900;
    stateRef.current.scrollMorph = stateRef.current.prefersReducedMotion
      ? 0
      : Math.max(0, Math.min(1, window.scrollY / (vh * 0.92)));
  }, []);

  const handleHover = useCallback((id: number | null) => {
    setHoveredId(id);
    stateRef.current.isHovered = id !== null;
  }, []);

  // Leave room for the header and perspective at both ends of the ellipse.
  useEffect(() => {
    function updateDimensions() {
      const w = window.innerWidth;
      const h = window.innerHeight;

      const card = cardRefs.current[0];
      if (!card) return;
      const s = stateRef.current;
      const height = card.offsetHeight;
      const width = card.offsetWidth;
      s.rx = Math.min(780, w * .427, (w - width * 1.13) / 2 - 8);
      s.ry = Math.min(360, h * .321, (h - height - 88) / 2);
      s.rz = Math.min(142, h * .158);
      s.portraitScale = Math.min(w * .52, h * .36, 360) / height;
    }

    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

  // Animate featured card scale when single card phase begins
  useEffect(() => {
    if (!showSingleCard) {
      stateRef.current.singleCardScale = 0;
      return;
    }

    if (stateRef.current.singleCardScale >= 1) return;

    if (stateRef.current.prefersReducedMotion) {
      stateRef.current.singleCardScale = 1;
      return;
    }

    const tween = gsap.to(stateRef.current, {
      singleCardScale: 1,
      duration: .68,
      ease: "expo.out",
    });

    return () => {
      tween.kill();
    };
  }, [showSingleCard]);

  // Animate the fan-out / burst expansion from the featured card to the full 3D ring!
  useEffect(() => {
    if (!isBursting) {
      stateRef.current.burstProgress = 0;
      return;
    }

    if (stateRef.current.burstProgress >= 1) return;

    if (stateRef.current.prefersReducedMotion) {
      stateRef.current.burstProgress = 1;
      return;
    }

    const tween = gsap.to(stateRef.current, {
      burstProgress: 1,
      duration: 1.17,
      ease: "none",
    });

    return () => {
      tween.kill();
    };
  }, [isBursting]);

  // Subtle mouse parallax tracking with soft damping
  useEffect(() => {
    function handleMouseMove(e: MouseEvent) {
      const cx = window.innerWidth / 2;
      const norm = (e.clientX - cx) / cx;
      stateRef.current.mouseTarget = norm * 0.28;
    }

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  // Wheel impulse listener (immediate reactive kick on mouse wheel or trackpad flick)
  useEffect(() => {
    function handleWheel(e: WheelEvent) {
      // Normalize delta across browsers
      const delta = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120);
      stateRef.current.wheelVelocity += delta * 0.00015;
    }

    window.addEventListener("wheel", handleWheel, { passive: true });
    return () => window.removeEventListener("wheel", handleWheel);
  }, []);

  // Interactive Drag & Momentum Handling
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    const s = stateRef.current;
    s.isDragging = true;
    s.dragStartX = e.clientX;
    s.lastDragX = e.clientX;
    s.lastDragTime = performance.now();
    s.dragVelocity = 0;
    s.dragDistance = 0;
  }, []);

  useEffect(() => {
    function handleGlobalPointerMove(e: PointerEvent) {
      const s = stateRef.current;
      if (!s.isDragging) return;

      const now = performance.now();
      const dt = Math.max(1, now - s.lastDragTime);
      const deltaX = e.clientX - s.lastDragX;
      s.dragDistance += Math.abs(deltaX);

      // Map horizontal pixel drag to angular rotation in radians
      const radDelta = deltaX / (s.rx * 1.8);
      s.currentRot += radDelta;
      s.targetRot += radDelta;

      // Capture instantaneous flick velocity
      s.dragVelocity = (radDelta / dt) * 16.67;

      s.lastDragX = e.clientX;
      s.lastDragTime = now;
    }

    function handleGlobalPointerUp() {
      stateRef.current.isDragging = false;
    }

    window.addEventListener("pointermove", handleGlobalPointerMove);
    window.addEventListener("pointerup", handleGlobalPointerUp);
    window.addEventListener("pointercancel", handleGlobalPointerUp);

    return () => {
      window.removeEventListener("pointermove", handleGlobalPointerMove);
      window.removeEventListener("pointerup", handleGlobalPointerUp);
      window.removeEventListener("pointercancel", handleGlobalPointerUp);
    };
  }, []);

  // Continuous RAF render loop with scroll reactivity & physics (matches ellioteriksson.com)
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();
    let lastScrollY = typeof window !== "undefined" ? window.scrollY : 0;
    const numCards = memberList.length || members.length;
    const step = (Math.PI * 2) / numCards;

    const spreadEase = gsap.parseEase("power3.inOut");

    function renderLoop(now: number) {
      const dtMs = Math.min(50, Math.max(1, now - lastTime));
      const dtSec = dtMs / 1000;
      lastTime = now;
      const frameDelta = dtSec * 60; // normalized to 60fps

      const s = stateRef.current;
      const burst = s.burstProgress;
      const singleScale = s.singleCardScale;
      const featIdx = s.featuredIndex % numCards;

      if (burst > 0 && !s.prefersReducedMotion) {
        // Query Lenis scroll velocity or calculate fallback from window.scrollY
        const lenis = getLenis();
        const lenisVel = lenis?.velocity ?? 0;

        const curScrollY = window.scrollY;
        const nativeVel = ((curScrollY - lastScrollY) / dtMs) * 16.67;
        lastScrollY = curScrollY;

        // Use whichever velocity source has active motion
        const effectiveVel = Math.abs(lenisVel) > 0.05 ? lenisVel : nativeVel;

        // Calculate dynamic reactive boost from page scrolling
        // Normal scroll (vel ~ 25px): ~0.0042 boost (~7x faster)
        // Fast scroll (vel ~ 60px): ~0.010 boost (~16x faster)
        // Hard flick / heavy scroll: capped at 0.025 (~38x faster)
        const targetBoost = Math.max(
          -0.025,
          Math.min(0.025, (effectiveVel / 30) * 0.0045)
        );

        // Framerate-independent exponential smoothing
        const smoothFactor = 1 - Math.pow(0.02, dtSec);
        s.scrollBoost += (targetBoost - s.scrollBoost) * smoothFactor;
        if (Math.abs(s.scrollBoost) < 1e-6) s.scrollBoost = 0;

        // Decay wheel velocity impulse smoothly
        s.wheelVelocity *= Math.pow(0.06, dtSec);
        if (Math.abs(s.wheelVelocity) < 1e-6) s.wheelVelocity = 0;

        // Decay drag velocity flick momentum
        if (!s.isDragging) {
          s.dragVelocity *= Math.pow(0.08, dtSec);
          if (Math.abs(s.dragVelocity) < 1e-6) s.dragVelocity = 0;
        }

        // Base idle speed (gently slows when hovered to allow easy reading / clicking)
        const targetBaseSpeed = s.isHovered ? 0.0001 : 0.00065;

        // Combined dynamic angular velocity
        const dynamicSpeed = s.isDragging
          ? 0
          : (targetBaseSpeed + s.scrollBoost + s.wheelVelocity + s.dragVelocity) *
            frameDelta;

        s.targetRot += dynamicSpeed;
        s.currentRot +=
          (s.targetRot + s.mouseTarget - s.currentRot) * (0.08 * frameDelta);
      }

      const curScrollYForMorph = window.scrollY;
      const vh = window.innerHeight || 900;
      const rawMorph =
        burst > 0 && !s.prefersReducedMotion
          ? Math.max(0, Math.min(1, curScrollYForMorph / (vh * 0.92)))
          : 0;
      const morphSmooth = 1 - Math.pow(0.0012, dtSec);
      s.scrollMorph += (rawMorph - s.scrollMorph) * morphSmooth;
      if (rawMorph === 0 && s.scrollMorph < 0.0005) s.scrollMorph = 0;

      const m = s.scrollMorph;
      // Fast responsive tilt into a horizontal 3D orbital halo on initial scroll
      const tiltT = Math.min(1, m / 0.68);
      const tiltEase = 1 - Math.pow(1 - tiltT, 2.4);
      // Smooth iris aperture expansion outward around the incoming highlights frame
      const expandEase = m * m * (3 - 2 * m) + Math.pow(m, 2.4) * 0.38;
      // Dissolve cleanly in the second half of the handoff before #gallery locks at top
      const fadeProgress = Math.max(
        0,
        Math.min(1, (m - 0.36) / (0.9 - 0.36))
      );
      const ringFade = Math.pow(1 - fadeProgress, 1.65);

      const rot = s.currentRot + m * 1.55;
      const rx = s.rx * (1 + .48 * expandEase);
      const ry = s.ry * (1 - .86 * tiltEase);
      const rz = s.rz * (1 + .65 * tiltEase);
      const orbitLiftY = -vh * .17 * tiltEase;
      const morphScale = 1 - .14 * fadeProgress;

      for (let i = 0; i < numCards; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const featured = i === featIdx;
        if (burst === 0) {
          el.style.pointerEvents = "none";
          el.style.opacity = featured ? String(Math.min(1, singleScale * 2)) : "0";
          if (featured) {
            const y = (1 - singleScale) * vh * .48;
            el.style.transform = 'translate3d(-50%, calc(-50% + ' + y + 'px), 0) scale(' + s.portraitScale + ')';
          }
          continue;
        }

        el.style.pointerEvents = m > .24 || burst < .93 ? "none" : "auto";
        if (ringFade <= .002) {
          el.style.opacity = "0";
          continue;
        }

        // Offset the stack just enough to show its edges before the quick release.
        const index = (i - featIdx + numCards) % numCards;
        const t = Math.min(1, Math.max(0, (burst - index / numCards * .09) / .91));
        const spread = spreadEase(t);
        const fan = Math.sin(Math.PI * Math.min(1, t / .76));
        const phi = index * step + Math.PI / 2 - rot;
        const side = Math.sin(phi);
        const depth = Math.cos(phi);
        const norm = (depth + 1) / 2;
        const stack = featured ? 0 : fan * Math.min(rx * .125, 46);
        const x = side * rx * spread + stack * Math.sin(index * 2.4);
        const y = (ry * depth + orbitLiftY) * spread + stack * Math.cos(index * 2.4);
        const z = rz * depth * spread - index * 3 * (1 - spread);
        const scale = s.portraitScale * (1 - spread) + (.9 + .1 * norm) * morphScale * spread;
        const opacity = (featured ? 1 : Math.min(1, t * 12)) * (1 - .53 * (1 - norm) * spread);
        const rotY = -side * (12 + 20 * tiltEase) * spread;
        const rotX = tiltEase * (24 + 10 * depth);
        const rotZ = -side * 11 * tiltEase + (featured ? 0 : Math.sin(index * 2) * fan * 7);

        el.style.transform = `translate3d(calc(-50% + ${x.toFixed(2)}px), calc(-50% + ${y.toFixed(2)}px), ${z.toFixed(2)}px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = (opacity * ringFade).toFixed(3);
        el.style.zIndex = String(Math.round(100 + z));
      }

      animId = requestAnimationFrame(renderLoop);
    }

    animId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(animId);
  }, [memberList.length]);

  return (
    <div
      ref={containerRef}
      inert={!isBursting}
      className="absolute inset-0 flex items-center justify-center pointer-events-none perspective-1200 overflow-visible select-none touch-pan-y"
    >
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        className="relative w-full h-full flex items-center justify-center transform-style-3d will-change-transform pointer-events-none"
      >
        {memberList.map((member, i) => (
          <TransitionLink
            key={member.id}
            href={`/${getMemberSlug(member)}`}
            aria-label={member.name}
            ref={(node) => {
              cardRefs.current[i] = node as unknown as HTMLAnchorElement;
            }}
            data-cursor="VIEW PROFILE"
            onPointerDown={handlePointerDown}
            onClick={(e) => {
              // If user was dragging horizontally (> 6px), cancel link navigation
              if (stateRef.current.dragDistance > 6) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            className="absolute left-1/2 top-1/2 aspect-[3/4] h-[min(26vw,21dvh,184px)] pointer-events-auto touch-pan-y will-change-transform select-none cursor-pointer block focus:outline-none"
            style={{
              transform: "translate3d(-50%, -50%, 0) scale(0.95)",
              opacity: 0,
              zIndex: i === featuredIndex ? 55 : 1,
            }}
          >
            <MemberCard
              member={member}
              isHovered={hoveredId === member.id}
              onHover={handleHover}
              priority={i === featuredIndex}
            />
          </TransitionLink>
        ))}
      </div>
    </div>
  );
});

export default IrisCarousel;
