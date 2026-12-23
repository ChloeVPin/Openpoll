import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { Stroke } from "@/components/logo";

/** Arabic, Hebrew and other scripts that run from right to left. */
const RIGHT_TO_LEFT =
  /^[^\p{L}]*[\p{sc=Arab}\p{sc=Hebr}\p{sc=Syrc}\p{sc=Thaa}\p{sc=Nkoo}]/u;

/** The question and its answers follow the direction of the question. */
export function Asked({
  question,
  children,
}: {
  question: string;
  children: ReactNode;
}) {
  return (
    <div dir={RIGHT_TO_LEFT.test(question) ? "rtl" : "ltr"}>{children}</div>
  );
}

/** The white sheet: a question, its answers and a foot. */
export function Sheet({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-sheet bg-sheet px-5 pt-7 pb-5 sm:px-10 sm:pt-10 sm:pb-8">
      {children}
    </div>
  );
}

export function questionStyle(question: string) {
  const size = question.length > 120 ? "text-question-long" : "text-question";
  return `${size} mb-7 font-semibold tracking-[-0.02em] text-balance sm:mb-8`;
}

export function Question({ children }: { children: string }) {
  return <h1 className={questionStyle(children)}>{children}</h1>;
}

/** The line under the answers. */
export function Foot({ children }: { children: ReactNode }) {
  return (
    <div className="box-content flex min-h-11 flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-5 text-muted sm:pt-6">
      {children}
    </div>
  );
}

export type OptionResult = { votes: number; percent: number };

/**
 * One answer. Create puts a text field in it, voting puts a choice in it, and
 * a result gives it a bar. The row itself stays the same.
 */
export function Option({
  mine = false,
  result,
  action,
  children,
}: {
  mine?: boolean;
  result?: OptionResult;
  /** A control at the end of the row, where a result has its number. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const tiny = result && result.votes > 0 && result.percent === 0;

  return (
    <li
      className="option"
      data-mine={mine || undefined}
      data-result={result ? "" : undefined}
      style={{ "--share": result?.percent ?? 0 } as CSSProperties}
    >
      <Stroke className="option-stroke" />
      <div className="option-text">{children}</div>
      {action || (
        <span
          className="option-percent"
          data-tiny={tiny || undefined}
          aria-hidden
        />
      )}
      <span
        className="option-bar"
        data-votes={result?.votes || undefined}
        aria-hidden
      >
        <span />
      </span>
      {result && (
        <>
          <span className="option-count" aria-hidden>
            {result.votes.toLocaleString("en")}
          </span>
          <span className="sr-only">
            {tiny ? "less than 1" : result.percent}%, {result.votes}{" "}
            {result.votes === 1 ? "vote" : "votes"}
            {mine && ", your answer"}
          </span>
        </>
      )}
    </li>
  );
}

/** A text field that is as tall as its text. */
export function GrowingField({
  className,
  ...props
}: ComponentProps<"textarea"> & { value: string }) {
  return (
    <span
      className={`grow ${className ?? ""}`}
      data-value={props.value || props.placeholder}
    >
      <textarea rows={1} dir="auto" {...props} />
    </span>
  );
}
