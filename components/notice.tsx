import type { ReactNode } from "react";
import { Sheet } from "@/components/sheet";

/** A sheet that says one thing instead of asking one. */
export function Notice({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Sheet>
      <h1 className="mb-4 text-question font-semibold tracking-[-0.02em] text-balance">
        {title}
      </h1>
      <div className="grid justify-items-start gap-5 text-row text-muted">
        {children}
      </div>
    </Sheet>
  );
}
