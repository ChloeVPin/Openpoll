import Link from "next/link";
import { Notice } from "@/components/notice";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <Notice title="There is no poll here">
      <p>The link may be mistyped, or the poll was deleted.</p>
      <Link href="/" className="button button-main text-small">
        Make a poll
      </Link>
    </Notice>
  );
}
