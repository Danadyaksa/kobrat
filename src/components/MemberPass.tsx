"use client";

import { useMemo, useRef, useState, type Ref } from "react";
import { motion, useSpring, useMotionTemplate, useMotionValue, useReducedMotion } from "motion/react";
import { RotateCw } from "lucide-react";
import Image from "next/image";
import type { Member } from "@/data/members";
import type { Moment } from "@/data/moments";
import "./member-pass.css";

function ProfileBarcode({ seed }: { seed: string }) {
  const bars = useMemo(() => {
    const list: { w: number; gap: number }[] = [];
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    for (let i = 0; i < 26; i++) {
      hash ^= hash << 13;
      hash ^= hash >>> 17;
      hash ^= hash << 5;
      const v = Math.abs(hash);
      list.push({
        w: (v % 3) + 1,
        gap: ((v >> 3) % 2) + 1,
      });
    }
    return list;
  }, [seed]);

  let x = 0;
  return (
    <svg
      width="104"
      height="16"
      viewBox="0 0 104 16"
      fill="currentColor"
      aria-hidden="true"
      className="passBarcode"
    >
      {bars.map((b, idx) => {
        const curX = x;
        x += b.w + b.gap;
        if (curX + b.w > 104) return null;
        return <rect key={idx} x={curX} y={0} width={b.w} height={16} />;
      })}
    </svg>
  );
}

interface Props {
  member: Member;
  frames: Moment[];
  photoRef?: Ref<HTMLSpanElement>;
  preview?: boolean;
}

export default function MemberPass({ member, frames, photoRef, preview = false }: Props) {
  const [back, setBack] = useState(false);
  const reduced = useReducedMotion();
  const moved = useRef(false);
  const nickname = member.nickname.trim() || member.name.trim() || "Kobrat";
  const serial = String(member.id).padStart(2, "0");
  const fact = member.funFact?.trim() || member.bio?.trim();
  const first = [...frames].sort((a, b) => a.year.localeCompare(b.year))[0];
  const note = fact || (first ? `“${first.title}” · ${first.year}` : member.name);
  const label = member.funFact?.trim() ? "Fun fact" : fact ? "Bio" : first ? "From the archive" : "Member";
  const barcode = <ProfileBarcode seed={`${member.id}-${member.name}`} />;
  const dragState = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
  });

  const rawDragX = useMotionValue(0);
  const rawDragY = useMotionValue(0);
  const dragX = useSpring(rawDragX, { stiffness: 250, damping: 16, mass: 0.75 });
  const dragY = useSpring(rawDragY, { stiffness: 250, damping: 16, mass: 0.75 });

  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const rawSwingZ = useMotionValue(0);
  const tiltX = useSpring(rawTiltX, { stiffness: 210, damping: 20, mass: 0.55 });
  const tiltY = useSpring(rawTiltY, { stiffness: 210, damping: 20, mass: 0.55 });
  const swingZ = useSpring(rawSwingZ, { stiffness: 190, damping: 14, mass: 0.8 });

  const sheenPos = useSpring(50, { stiffness: 190, damping: 24 });
  const sheenAlpha = useSpring(0, { stiffness: 190, damping: 24 });
  const sheenY = useSpring(50, { stiffness: 190, damping: 24 });
  const sheen = useMotionTemplate`radial-gradient(ellipse 52% 43% at ${sheenPos}% ${sheenY}%, #fff9, #fff0 83%), linear-gradient(118deg, transparent 25%, #99eaff80, #fda6fd66, #ffe59777, transparent 75%)`;
  const sheenOffset = useMotionTemplate`center, ${sheenPos}% ${sheenY}%`;

  const handlePortraitDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || !e.isPrimary) return;
    moved.current = false;
    if (preview || reduced) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
    };
    sheenAlpha.set(0.6);
  };

  const handlePortraitPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const ds = dragState.current;
    if (preview || reduced || !e.isPrimary) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    sheenY.set((ny + 0.5) * 100);
    if (ds.active) {
      const dx = e.clientX - ds.startX;
      const dy = e.clientY - ds.startY;
      if (Math.hypot(dx, dy) > 6) moved.current = true;
      const stepX = e.clientX - ds.lastX;
      ds.lastX = e.clientX;

      const dampedX =
        Math.sign(dx) * Math.min(120, Math.pow(Math.abs(dx), 0.84) * 1.5);
      const dampedY =
        Math.sign(dy) * Math.min(100, Math.pow(Math.abs(dy), 0.84) * 1.4);

      rawDragX.set(dampedX);
      rawDragY.set(dampedY);
      rawSwingZ.set(Math.max(-14, Math.min(14, dampedX * 0.08 + stepX * 0.28)));
      rawTiltY.set(Math.max(-20, Math.min(20, dampedX * 0.15)));
      rawTiltX.set(Math.max(-18, Math.min(18, -dampedY * 0.14)));
      sheenPos.set(50 + dampedX * 0.35);
      return;
    }

    rawTiltX.set(-ny * 16);
    rawTiltY.set(nx * 20);
    rawSwingZ.set(nx * 2.2);
    sheenPos.set((nx + 0.5) * 100);
    sheenAlpha.set(0.48);
  };

  const handlePortraitUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const ds = dragState.current;
    if (!ds.active || e.pointerId !== ds.pointerId) return;
    if (e.currentTarget.hasPointerCapture(ds.pointerId)) {
      e.currentTarget.releasePointerCapture(ds.pointerId);
    }
    ds.active = false;
    rawDragX.set(0);
    rawDragY.set(0);
    rawSwingZ.set(0);
    rawTiltX.set(0);
    rawTiltY.set(0);
    sheenAlpha.set(0);
  };

  const handlePortraitLeave = () => {
    if (dragState.current.active) return;
    rawTiltX.set(0);
    rawTiltY.set(0);
    rawSwingZ.set(0);
    sheenAlpha.set(0);
  };

  const foil = (
    <motion.span className="passFoil" aria-hidden="true"
      style={{ opacity: sheenAlpha, backgroundImage: sheen, backgroundPosition: sheenOffset }} />
  );

  return (
    <motion.button
      type="button"
      className="memberPass"
      aria-label={preview ? "Balik kartu pratinjau" : `Flip ${nickname}’s card`}
      aria-pressed={back}
      aria-describedby={back ? `pass-note-${member.id}` : undefined}
      data-cursor={preview ? undefined : "FLIP"}
      onPointerDown={handlePortraitDown}
      onPointerMove={handlePortraitPointerMove}
      onPointerUp={handlePortraitUp}
      onPointerCancel={handlePortraitUp}
      onLostPointerCapture={handlePortraitUp}
      onPointerLeave={handlePortraitLeave}
      onClick={(event) => {
        if (event.detail === 0 || !moved.current) setBack((value) => !value);
      }}
      style={{ x: dragX, y: dragY, rotateX: tiltX, rotateY: tiltY, rotateZ: swingZ }}
    >
      <span className="passRotor">
        <span className="passFace passFront" aria-hidden={back}>
          <span className="passLine">
            <span className="passWord">kobrat</span>
            <span className="passCode">KBRT · {nickname}</span>
          </span>
          <span className="passPhoto">
            <span className="passPortrait" ref={photoRef}>
              {member.image && <Image src={member.image} alt={member.name} fill priority={!preview}
                unoptimized={member.image.startsWith("blob:")} sizes={preview ? "300px" : "(max-width: 640px) 90vw, 420px"}
                draggable={false} className="object-cover" />}
            </span>
          </span>
          <span className="passLine">
            {barcode}
            <span className="passName">{member.name}</span>
            <RotateCw size={15} aria-hidden="true" />
          </span>
          {foil}
        </span>
        <span className="passFace passBack" aria-hidden={!back}>
          <span className="passLine">
            <span className="passWord">kobrat</span>
            <span className="passCode">Member no. {serial}</span>
          </span>
          <span className="passStory" id={`pass-note-${member.id}`}>
            <span className="passSeal" aria-hidden="true">k</span>
            <span className="passAlias">{nickname}</span>
            <span className="passCaption">{label}</span>
            <span className="passNote">{note}</span>
          </span>
          <span className="passLine">
            {barcode}
            <span className="passCode">{frames.length} {frames.length === 1 ? "frame" : "frames"}</span>
            <RotateCw size={15} aria-hidden="true" />
          </span>
          {foil}
        </span>
      </span>
    </motion.button>
  );
}
