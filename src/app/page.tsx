"use client";

import { useState } from "react";
import SiteFooter from "@/components/SiteFooter";
import "./home.css";
import Preloader from "@/components/Preloader";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import CollectiveGallery from "@/components/CollectiveGallery";
import { usePageTransition } from "@/components/PageTransition";

export default function Home() {
  const { introSeen } = usePageTransition();
  const [phase, setPhase] = useState<"loading" | "portrait" | "orbit">("loading");

  return (
    <div className="relative min-h-screen bg-white text-[#0c0c0c] flex flex-col selection:bg-[#0c0c0c] selection:text-white cursor-default">
      {!introSeen && <Preloader onPhase={setPhase} />}
      <Header introComplete={introSeen} />

      {/* Main Content Sections at z-[50] */}
      <main className="flex-1 flex flex-col relative w-full z-[50]">
        <Hero
          introComplete={introSeen}
          showSingleCard={introSeen || phase !== "loading"}
          isBursting={introSeen || phase === "orbit"}
        />

        {/* Interactive Collective 8-Friend Gallery */}
        <CollectiveGallery />
      </main>

      <SiteFooter />
    </div>
  );
}
