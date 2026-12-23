"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion, useSpring } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, LayoutGrid, List, X } from "lucide-react";
import SiteFooter from "@/components/SiteFooter";
import Header from "@/components/Header";
import TransitionLink from "@/components/TransitionLink";
import { getLenis } from "@/components/SmoothScroll";
import { type Moment, moments as staticMoments } from "@/data/moments";
import { members, findMemberBySlug, getMemberSlug } from "@/data/members";
import "./gallery.css";

const ease = [.2, .8, .2, 1] as const;
const tilts = [-2.1, 1.55, -1.25, 1.9, -.85, 1.35];
const twoDigits = (n: number) => String(n).padStart(2, "0");

function details(moment: Moment) {
  return [moment.location?.split("//")[0].trim(), moment.date?.trim() || moment.year]
    .filter(Boolean).join("  ·  ");
}

type EntryProps = { moment: Moment; index: number; open: () => void };

function PhotoPrint({ moment, index, open }: EntryProps) {
  const reduced = useReducedMotion();
  const pitch = useSpring(0, { stiffness: 165, damping: 20 });
  const yaw = useSpring(0, { stiffness: 165, damping: 20 });

  function tilt(event: React.PointerEvent<HTMLElement>) {
    if (reduced || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    pitch.set((.5 - (event.clientY - rect.top) / rect.height) * 7);
    yaw.set(((event.clientX - rect.left) / rect.width - .5) * 8);
  }

  return (
    <motion.article
      className="gallerySlot"
      onPointerMove={tilt}
      onPointerLeave={() => { pitch.set(0); yaw.set(0); }}
      initial={reduced ? false : { opacity: 0, y: -18, scale: 1.045 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true }}
      transition={{ duration: .52, ease, delay: (index % 3) * .085 }}
    >
      <motion.button
        type="button"
        onClick={open}
        aria-label={`Open ${moment.title}`}
        aria-haspopup="dialog"
        data-cursor="VIEW"
        className="galleryPrint"
        style={{ rotateX: pitch, rotateY: yaw }}
        animate={{ rotate: reduced ? 0 : tilts[index % tilts.length], y: 0 }}
        whileHover={reduced ? undefined : { rotate: 0, y: -7 }}
        whileFocus={reduced ? undefined : { rotate: 0, y: -5 }}
        whileTap={reduced ? undefined : { scale: .985 }}
        transition={{ type: "spring", stiffness: 195, damping: 22 }}
      >
        <motion.span
          className="galleryPhoto"
          layoutId={reduced ? undefined : "print-" + moment.id}
          transition={{ duration: .46, ease }}
        >
          <Image src={moment.image} alt={moment.title} fill
            loading={index < 3 ? "eager" : "lazy"}
            sizes="(max-width: 659px) 92vw, (max-width: 1049px) 45vw, 350px"
            className="object-cover" />
        </motion.span>
        <span className="galleryCaption">
          <span className="galleryTitle">{moment.title}</span>
          <ArrowUpRight size={19} strokeWidth={1.6} aria-hidden />
        </span>
        <span className="galleryImprint">
          <span>{details(moment)}</span>
          <span className="galleryNumber">{twoDigits(index + 1)}</span>
        </span>
      </motion.button>
    </motion.article>
  );
}

function PhotoIndex({ photos, open }: { photos: Moment[]; open: (index: number) => void }) {
  const reduced = useReducedMotion();
  const [preview, setPreview] = useState<Moment | null>(null);
  const x = useSpring(0, { stiffness: 200, damping: 25, mass: .45 });
  const y = useSpring(0, { stiffness: 200, damping: 25, mass: .45 });

  function follow(event: React.PointerEvent, photo: Moment) {
    if (reduced || event.pointerType !== "mouse" || window.innerWidth < 1024) return;
    const left = event.clientX + 380 < window.innerWidth ? event.clientX + 26 : event.clientX - 362;
    const top = Math.max(62, Math.min(event.clientY - 100, window.innerHeight - 225));
    if (!preview) {
      x.jump(left);
      y.jump(top);
    } else {
      x.set(left);
      y.set(top);
    }
    setPreview(photo);
  }

  return (
    <div className="galleryIndex" onPointerLeave={() => setPreview(null)}>
      {photos.map((photo, i) => (
        <button key={photo.id} type="button" className="galleryRow" data-cursor="VIEW"
          aria-haspopup="dialog" onPointerMove={event => follow(event, photo)}
          onClick={() => { setPreview(null); open(i); }}>
          <span className="galleryNumber">{twoDigits(i + 1)}</span>
          <span className="galleryTitle">{photo.title}</span>
          <span className="galleryMeta">{details(photo)}</span>
          <ArrowUpRight size={21} strokeWidth={1.5} aria-hidden />
        </button>
      ))}
      <AnimatePresence>
        {preview && (
          <motion.div className="galleryPreview" style={{ x, y, rotate: -3 }}
            initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: .95 }} transition={{ duration: .16 }}>
            <div className="galleryPhoto">
              <Image src={preview.image} alt="" fill sizes="340px" className="object-cover" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Viewer({ photos, start, grid, close }: {
  photos: Moment[]; start: number; grid: boolean; close: () => void;
}) {
  const [index, setIndex] = useState(start);
  const reduced = useReducedMotion();
  const closeButton = useRef<HTMLButtonElement>(null);
  const photo = photos[index];
  const step = (delta: number) => setIndex(i => (i + delta + photos.length) % photos.length);

  useEffect(() => {
    const lenis = getLenis();
    const oldOverflow = document.documentElement.style.overflow;
    lenis?.stop();
    document.documentElement.style.overflow = "hidden";
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      document.documentElement.style.overflow = oldOverflow;
      lenis?.start();
    };
  }, []);

  return (
    <motion.div
      role="dialog" tabIndex={-1} aria-modal="true" aria-label={photo.title} className="galleryViewer"
      layoutRoot data-lenis-prevent=""
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : .24 }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === "Escape") close();
        if (event.key === "ArrowRight") step(1);
        if (event.key === "ArrowLeft") step(-1);
        if (event.key === "Tab") {
          const controls = event.currentTarget.querySelectorAll<HTMLElement>("button, a");
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.shiftKey && event.target === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && event.target === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }}
    >
      <div className="galleryViewerBar">
        <span className="galleryTitle" aria-live="polite">{photo.title}</span>
        <span className="galleryCounter">{twoDigits(index + 1)} / {twoDigits(photos.length)}</span>
        {photos.length > 1 && <>
          <button type="button" aria-label="Previous photo" onClick={() => step(-1)}><ArrowLeft /></button>
          <button type="button" aria-label="Next photo" onClick={() => step(1)}><ArrowRight /></button>
        </>}
        <button type="button" ref={closeButton} aria-label="Close photo" onClick={close}><X /></button>
      </div>
      <div className="galleryStage" onClick={event => { if (event.target === event.currentTarget) close(); }}>
        <motion.div
          key={photo.id}
          layoutId={grid && !reduced ? "print-" + photo.id : undefined}
          initial={grid || reduced ? false : { opacity: 0, scale: .97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: reduced ? 0 : .46, ease }}
          className="galleryEnlarged"
        >
          <Image src={photo.image} alt={photo.title} fill sizes="(max-width: 1440px) 96vw, 1360px"
            className="object-contain" loading="eager" />
        </motion.div>
      </div>
      <div className="galleryStory">
        <div>
          {photo.description && <p>{photo.description}</p>}
          <p className="galleryMeta">{details(photo)}</p>
        </div>
        <div className="galleryPeople">
          {photo.members?.map(slug => {
            const member = findMemberBySlug(members, slug);
            return member && (
              <TransitionLink href={"/" + getMemberSlug(member)} key={slug}>
                {member.nickname || member.name}
              </TransitionLink>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

export default function GalleryPage() {
  const [photos, setPhotos] = useState<Moment[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [grid, setGrid] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadPhotos() {
      try {
        const res = await fetch("/api/moments", { cache: "no-store", signal: controller.signal });
        if (!res.ok) throw new Error("Could not load gallery");
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error("Invalid photo list");
        setPhotos(data);
      } catch {
        if (controller.signal.aborted) return;
        setPhotos(staticMoments);
        setOffline(true);
      }
    }
    loadPhotos();
    return () => controller.abort();
  }, []);

  function open(index: number) {
    opener.current = document.activeElement as HTMLElement;
    setSelected(index);
  }

  return (
    <>
      <div inert={selected !== null} className="relative flex flex-col min-h-dvh">
        <Header />
        <main className="galleryWall">
          <div className="galleryInner">
            <div className="galleryMasthead">
              <h1>gallery</h1>
              <div role="group" aria-label="Gallery layout" className="galleryControls">
                <span className="galleryMeta">{photos && twoDigits(photos.length) + (photos.length === 1 ? " frame" : " frames")}</span>
                <button type="button" aria-label="Grid view" aria-pressed={grid} onClick={() => setGrid(true)}>
                  <LayoutGrid />
                </button>
                <button type="button" aria-label="List view" aria-pressed={!grid} onClick={() => setGrid(false)}>
                  <List />
                </button>
              </div>
            </div>
            {offline && (
              <p role="status" className="galleryNotice">Showing saved photos. <button onClick={() => window.location.reload()}>Retry</button></p>
            )}
            {!photos ? (
              <p className="galleryNotice" role="status">Loading photos…</p>
            ) : !photos.length ? (
              <p className="galleryNotice">No photos yet.</p>
            ) : grid ? (
              <div className="galleryGrid">
                {photos.map((photo, i) => (
                  <PhotoPrint key={photo.id} moment={photo} index={i} open={() => open(i)} />
                ))}
              </div>
            ) : (
              <PhotoIndex photos={photos} open={open} />
            )}
          </div>
        </main>
        <SiteFooter />
      </div>
      <AnimatePresence onExitComplete={() => opener.current?.focus({ preventScroll: true })}>
        {photos && selected !== null && (
          <Viewer photos={photos} start={selected} grid={grid} close={() => setSelected(null)} />
        )}
      </AnimatePresence>
    </>
  );
}
