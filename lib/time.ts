const UNITS = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
] as const;

const relative = new Intl.RelativeTimeFormat("en");

/** "Ends in 3 days" or "Ended 2 hours ago". */
export function endText(endsAt: string, now: number): string {
  const left = new Date(endsAt).getTime() - now;
  const verb = left > 0 ? "Ends" : "Ended";
  for (const [unit, size] of UNITS) {
    const amount = Math.round(left / size);
    if (Math.abs(amount) >= 1)
      return `${verb} ${relative.format(amount, unit)}`;
  }
  return left > 0 ? "Ends in less than a minute" : "Ended just now";
}
