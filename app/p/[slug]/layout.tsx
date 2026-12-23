import type { Metadata, ResolvingMetadata } from "next";
import { findPoll } from "@/lib/polls";

type Props = { params: Promise<{ slug: string }>; children: React.ReactNode };

export async function generateMetadata(
  { params }: Props,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const poll = await findPoll((await params).slug);
  if (!poll) return { title: "Poll not found" };

  const text = { title: poll.question, description: poll.options.join(", ") };
  const { openGraph, twitter } = await parent;
  return {
    ...text,
    robots: { index: false }, // Polls are for people who were given the link
    openGraph: {
      ...text,
      siteName: "Openpoll",
      type: "website",
      images: openGraph?.images,
    },
    twitter: { ...text, card: "summary_large_image", images: twitter?.images },
  };
}

export default function PollLayout({ children }: Props) {
  return children;
}
