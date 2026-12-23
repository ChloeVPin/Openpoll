import Link from "next/link";
import { notFound } from "next/navigation";
import { Manage, Unlock } from "@/components/manage";
import { Notice } from "@/components/notice";
import { countVotes, findPoll, publicPoll } from "@/lib/polls";
import { isAdmin } from "@/lib/visitor";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function AdminPage({ params, searchParams }: Props) {
  const poll = await findPoll((await params).slug);
  if (!poll) notFound();

  const { token: given } = await searchParams;
  const token = typeof given === "string" ? given : null;

  if (await isAdmin(poll, token)) {
    return (
      <Manage
        poll={publicPoll(poll)}
        result={await countVotes(poll)}
        token={token}
      />
    );
  }
  if (poll.admin_password) {
    return (
      <Notice title="Enter the password for this poll">
        <Unlock slug={poll.slug} token={token} />
      </Notice>
    );
  }
  return (
    <Notice title="This page needs the admin link">
      <p>It is the address you saw right after making the poll.</p>
      <Link href={`/p/${poll.slug}`} className="button button-main text-small">
        Go to the poll
      </Link>
    </Notice>
  );
}
