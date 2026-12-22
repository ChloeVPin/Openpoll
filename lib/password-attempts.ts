const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export const TOO_MANY_ATTEMPTS =
  "Too many password attempts. Try again in 15 minutes.";

type Attempts = { count: number; resetAt: number };

// Kept on globalThis because Next.js can load this module more than once in one
// process. A restart clears it, and separate processes count separately.
const store = globalThis as typeof globalThis & {
  openpollPasswordAttempts?: Map<string, Attempts>;
};
const attempts = (store.openpollPasswordAttempts ??= new Map());

/**
 * Counts one password attempt. Returns false once the limit is reached.
 * Call it before checking the password, so parallel guesses are counted too.
 */
export function takePasswordAttempt(key: string): boolean {
  const now = Date.now();
  for (const [otherKey, { resetAt }] of attempts) {
    if (resetAt <= now) attempts.delete(otherKey);
  }

  const current = attempts.get(key) ?? { count: 0, resetAt: now + WINDOW_MS };
  if (current.count >= MAX_ATTEMPTS) return false;

  current.count += 1;
  attempts.set(key, current);
  return true;
}

export function clearPasswordAttempts(key: string) {
  attempts.delete(key);
}
