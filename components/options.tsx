import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Option } from "@/components/sheet";
import type { Live, Poll } from "@/lib/polls";

type Props = {
  poll: Poll;
  /** The result. Without it the rows have no bars. */
  live?: Live;
  /** The options this browser voted for. */
  mine?: number[] | null;
  /** Most votes first. Rows move to their new place when the order changes. */
  ranked?: boolean;
  /** Wraps an answer while it can still be picked. */
  choice?: (text: string, index: number) => ReactNode;
};

/** A poll's answers, to pick from or as a result. */
export function Options({ poll, live, mine, ranked = false, choice }: Props) {
  const result = live && live.voters > 0 ? live : undefined; // Without votes the rows stay as they were written
  const order = poll.options.map((_, index) => index);
  if (ranked && result)
    order.sort((a, b) => result.counts[b] - result.counts[a] || a - b);

  const list = useRef<HTMLUListElement>(null);
  useSmoothOrder(list, order.join());

  return (
    <ul ref={list}>
      {order.map((index) => {
        const text = poll.options[index];
        const votes = result?.counts[index] ?? 0;
        return (
          <Option
            key={index}
            mine={mine?.includes(index)}
            result={
              result && {
                votes,
                percent: Math.round((votes / result.voters) * 100),
              }
            }
          >
            {choice ? choice(text, index) : <span dir="auto">{text}</span>}
          </Option>
        );
      })}
    </ul>
  );
}

/** Lets rows glide from their old place instead of jumping. */
function useSmoothOrder(
  list: React.RefObject<HTMLUListElement | null>,
  order: string,
) {
  const tops = useRef(new Map<Element, number>());

  useLayoutEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const row of list.current!.children as HTMLCollectionOf<HTMLElement>) {
      const before = tops.current.get(row);
      const now = row.offsetTop;
      tops.current.set(row, now);
      if (before === undefined || before === now || still) continue;
      row.animate([{ translate: `0 ${before - now}px` }, { translate: "0" }], {
        duration: 600,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
    }
  }, [list, order]);
}
