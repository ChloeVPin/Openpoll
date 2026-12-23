"use client";

import { Notice } from "@/components/notice";
import "./globals.css";

export default function GlobalError() {
  return (
    <html lang="en">
      <body>
        <title>Openpoll</title>
        <main className="mx-auto max-w-2xl px-3 py-16 sm:px-6">
          <Notice title="Openpoll did not load">
            <button
              className="button button-main text-small"
              onClick={() => location.reload()}
            >
              Try again
            </button>
          </Notice>
        </main>
      </body>
    </html>
  );
}
