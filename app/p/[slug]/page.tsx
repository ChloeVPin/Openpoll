import { Vote } from "@/components/vote";
import { visitPoll } from "@/lib/visit";

export default async function PollPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { count, ...visit } = await visitPoll((await params).slug);
  const result = visit.voted || visit.ended ? await count() : undefined;
  return <Vote {...visit} result={result} />;
}
