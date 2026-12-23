"use client";

import { Notice } from "@/components/notice";

export default function ErrorPage() {
  return (
    <Notice title="This page did not load">
      <p>The server could not answer. Try again in a moment.</p>
      <button
        className="button button-main text-small"
        onClick={() => location.reload()}
      >
        Try again
      </button>
    </Notice>
  );
}
