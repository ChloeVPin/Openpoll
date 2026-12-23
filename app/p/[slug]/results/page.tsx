import { Result } from "@/components/result";
import { visitPoll } from "@/lib/visit";

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { count, poll, voted, ended } = await visitPoll((await params).slug);
  return (
    <Result poll={poll} voted={voted} ended={ended} result={await count()} />
  );
}
