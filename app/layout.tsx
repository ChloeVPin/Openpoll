import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import "./globals.css";

const description =
  "Ask a question, share the link and watch the answers come in. No account.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
  title: { default: "Openpoll", template: "%s" },
  description,
  openGraph: {
    siteName: "Openpoll",
    type: "website",
    title: "Openpoll",
    description,
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="mx-auto grid max-w-2xl gap-6 px-3 pb-16 sm:px-6">
          <header className="flex px-5 pt-5 sm:px-10 sm:pt-12">
            <Link
              href="/"
              className="flex items-center gap-2 rounded-control text-row font-semibold tracking-[-0.01em]"
            >
              <Logo className="h-6" />
              Openpoll
            </Link>
          </header>
          <main className="grid gap-6">{children}</main>
        </div>
      </body>
    </html>
  );
}
