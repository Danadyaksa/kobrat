"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ArrowUpRight, Film, Maximize2 } from "lucide-react";
import type { Moment } from "@/data/moments";
import TransitionLink from "./TransitionLink";
import "./photo-stack.css";

type Props = {
  name: string;
  frames: Moment[];
  onInspect: (index: number) => void;
  onFilm: () => void;
};

const number = (n: number) => String(n).padStart(2, "0");

export default function PhotoStack({ name, frames, onInspect, onFilm }: Props) {
  const [index, setIndex] = useState(0);
  const reduced = useReducedMotion();
  const dismissed = useRef(false);
  const total = frames.length;
  if (!total) return null;
  const current = index % total;
  const active = frames[current];
  const step = (delta: number) => setIndex((value) => (value + delta + total) % total);

  return (
    <section className="photoStack" aria-label={`Frames with ${name}`}
      onKeyDown={e => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          step(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      <div className="stackInner">
        <div className="stackTitle">
          <span className="stackMeta">KBRT / Personal archive</span>
          <h2>frames with <span>{name}</span></h2>
        </div>
        <div className="stackPrints">
          {frames.map((frame, i) => {
            const depth = (i - current + total) % total;
            if (depth > 2) return null;
            const front = depth === 0;
            const angle = [-2, 6, -9][depth];
            return (
              <motion.button key={frame.id} type="button"
                className="stackPrint" tabIndex={front ? 0 : -1}
                aria-label={`Open ${frame.title}`} aria-hidden={!front}
                style={{ zIndex: 3 - depth, pointerEvents: front ? "auto" : "none", touchAction: "pan-y" }}
                initial={false}
                animate={{ rotate: angle, x: [0, 11, -9][depth], y: [0, -5, 4][depth], scale: 1 - depth * .025 }}
                transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 190, damping: 22 }}
                drag={front && total > 1 ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }} dragElastic={.5} dragMomentum={false}
                onPointerDown={() => { dismissed.current = false; }}
                onDragStart={() => { dismissed.current = true; }}
                onDragEnd={(_, info) => {
                  if (Math.abs(info.offset.x) > 42) step(info.offset.x > 0 ? -1 : 1);
                }}
                onClick={event => {
                  if (front && (!dismissed.current || event.detail === 0)) onInspect(i);
                }}
                data-cursor="VIEW">
                <span className="printImage">
                  <Image src={frame.image} alt={frame.title} fill draggable={false}
                    sizes="(min-width: 1000px) 520px, 78vw" className="object-cover" />
                </span>
                <span className="printLabel">
                  <span>{frame.title}</span>
                  <span>{frame.year}</span>
                  <Maximize2 size={14} />
                </span>
              </motion.button>
            );
          })}
        </div>
        <div className="stackNav">
          <div className="stackControls">
            {total > 1 && <button type="button" aria-label="Previous photo" onClick={() => step(-1)}><ArrowLeft size={19}/></button>}
            <span aria-live="polite" aria-atomic="true">
              {number(current + 1)} <span>/ {number(total)}</span>
              <span className="sr-only">{active.title}</span>
            </span>
            {total > 1 && <button type="button" aria-label="Next photo" onClick={() => step(1)}><ArrowRight size={19}/></button>}
          </div>
          <div className="stackLinks">
            {total > 1 && <button type="button" onClick={onFilm}><Film size={15} /> Filmstrip</button>}
            <TransitionLink href="/gallery">Full gallery <ArrowUpRight size={15} /></TransitionLink>
          </div>
        </div>
      </div>
    </section>
  );
}
