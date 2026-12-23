import { countVotes, findPoll } from "@/lib/polls";
import { isAdmin } from "@/lib/visitor";

/** The current result. Open pages ask for it every few seconds. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const poll = await findPoll((await params).slug);
  if (!poll) return Response.json({ error: "Not found" }, { status: 404 });

  const token = new URL(request.url).searchParams.get("token");
  if (!poll.is_public && !(await isAdmin(poll, token))) {
    return Response.json({ error: "The result is private" }, { status: 403 });
  }

  return Response.json(await countVotes(poll), {
    headers: { "Cache-Control": "no-store" },
  });
}
