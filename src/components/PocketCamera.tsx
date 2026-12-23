"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BatteryFull, ChevronLeft, ChevronRight, Expand, Play, Zap } from "lucide-react";
import { motion, useReducedMotion, useSpring, useScroll, useTransform } from "motion/react";
import { type Moment } from "@/data/moments";
import { useExperience } from "./ExperienceProvider";
import { soundEngine } from "@/utils/soundEngine";
import "./pocket-camera.css";

const pad = (num: number) => String(num).padStart(2, "0");

export default function PocketCamera({ moments, onOpen }: {
  moments: Moment[];
  onOpen: (moment: Moment) => void;
}) {
  const [frame, setFrame] = useState(0);
  const section = useRef<HTMLElement>(null);
  const start = useRef<number | null>(null);
  const reduced = useReducedMotion();
  const { soundEnabled } = useExperience();
  const x = useSpring(0, { stiffness: 100, damping: 19 });
  const y = useSpring(0, { stiffness: 100, damping: 19 });
  const swing = useSpring(0, { stiffness: 64, damping: 5 });
  const { scrollYProgress } = useScroll({ target: section, offset: ["start end", "end start"] });
  const angle = useTransform(scrollYProgress, [0, .42, 1], [-16, -4, 3]);
  const rise = useTransform(scrollYProgress, [0, .4, 1], [48, 0, -20]);
  const charm = useTransform(() => swing.get() - angle.get() + x.get() * 1.3);
  const current = frame % moments.length;
  const photo = moments[current];
  if (!photo) return null;

  function step(direction: number) {
    if (soundEnabled) soundEngine.shutter();
    setFrame(n => (n + direction + moments.length) % moments.length);
    if (!reduced) {
      swing.jump(direction * 13);
      swing.set(0);
    }
  }

  return (
    <section ref={section} className="cameraRoll" aria-label="Camera roll"
      onPointerMove={event => {
        if (reduced || event.pointerType !== "mouse") return;
        const box = event.currentTarget.getBoundingClientRect();
        x.set(((event.clientX - box.left) / box.width - .5) * 18);
        y.set((.5 - (event.clientY - box.top) / box.height) * 14);
      }}
      onPointerLeave={() => { x.set(0); y.set(0); }}>
      <div className="rollBar">
        <h2>camera roll</h2>
        <div className="rollControls">
          <button type="button" aria-label="Previous photo" onClick={() => step(-1)}><ArrowLeft /></button>
          <button type="button" aria-label="Next photo" onClick={() => step(1)}><ArrowRight /></button>
        </div>
      </div>
      <div className="cameraTable">
        <motion.div className="compact" style={reduced ? {} : { rotateX: y, rotateY: x, rotateZ: angle, y: rise }}
          onPointerDown={event => {
            if (!event.isPrimary) return;
            start.current = event.clientX;
            if (event.target instanceof Element) event.target.setPointerCapture(event.pointerId);
          }}
          onPointerCancel={() => { start.current = null; }}
          onPointerUp={event => {
            if (start.current !== null && Math.abs(event.clientX - start.current) > 32) {
              step(event.clientX < start.current ? 1 : -1);
              start.current = null;
            }
          }}
          onClickCapture={event => {
            if (event.detail && start.current === null) event.stopPropagation();
          }}>
          <div className="cameraEdge" />
          <button type="button" className="release" aria-label="Advance frame" onClick={() => step(1)} />
          <div className="cameraShell">
            <div className="monitor">
              <button className="lcd" type="button" data-cursor="INSPECT" aria-label={`Enlarge ${photo.title}`} onClick={() => onOpen(photo)}>
                <Image key={photo.image} src={photo.image} alt={photo.title} fill draggable={false} sizes="(max-width:760px) 65vw, 480px" />
                <span className="lcdTop"><Play fill="white" /> <BatteryFull /></span>
                <span className="lcdBase">{photo.year} <span>{pad(current + 1)}/{pad(moments.length)}</span></span>
              </button>
              <span className="deviceMark">kobrat</span>
            </div>
            <div className="hardware">
              <div className="grip" />
              <div className="deviceModel">K–08 <i /></div>
              <div className="dial">
                <button type="button" aria-label="Rewind" onClick={() => step(-1)}><ChevronLeft /></button>
                <button type="button" aria-label="Inspect photo" onClick={() => onOpen(photo)}><Expand /></button>
                <button type="button" aria-label="Forward" onClick={() => step(1)}><ChevronRight /></button>
                <Zap className="dialFlash" fill="currentColor" />
              </div>
              <div className="speaker" />
            </div>
          </div>
          <motion.div aria-hidden="true" className="eightChain" style={reduced ? {} : { rotate: charm }}>
            <div className="chainRing" />
            <div className="beads" />
            <div className="eightBall"><span>8</span></div>
          </motion.div>
        </motion.div>
      </div>
      <div className="rollBar rollInfo" aria-live="polite">
        <span>{photo.title}</span>
        <span>{[photo.location, photo.year].filter(Boolean).join(", ")}</span>
      </div>
    </section>
  );
}

