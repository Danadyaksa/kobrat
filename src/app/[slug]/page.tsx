import { Suspense } from "react";
import { notFound } from "next/navigation";
import { findMemberBySlug, members } from "@/data/members";
import { moments } from "@/data/moments";
import { readCollection } from "@/server/storage";
import MemberProfileClient from "@/components/MemberProfileClient";

interface PageProps {
  params: Promise<{ slug: string }>;
}

const RESERVED_SLUGS = [
  "admin",
  "api",
  "uploads",
  "members",
  "gallery",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
];

async function MemberContent({ params }: PageProps) {
  const { slug } = await params;

  if (RESERVED_SLUGS.includes(slug.toLowerCase())) {
    notFound();
  }

  const [allMembers, allMoments] = await Promise.all([
    readCollection("members").then(result => result.data).catch(() => members),
    readCollection("moments").then(result => result.data).catch(() => moments),
  ]);

  const member = findMemberBySlug(allMembers, slug);

  if (!member) {
    notFound();
  }

  return (
    <MemberProfileClient
      slug={slug}
      initialMember={member}
      initialMembers={allMembers}
      initialMoments={allMoments}
    />
  );
}

export default function MemberProfilePage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-white flex items-center justify-center text-[13px] text-[#767676]">
          Loading member profile...
        </div>
      }
    >
      <MemberContent params={params} />
    </Suspense>
  );
}
