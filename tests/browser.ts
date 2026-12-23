import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { vi } from "vitest";
import * as actions from "@/app/actions";
import { GET } from "@/app/p/[slug]/live/route";
import type { Live } from "@/lib/polls";

type Jar = Map<string, { value: string; path: string }>;
const request = new AsyncLocalStorage<{ jar: Jar; path: string }>();

// Next.js reads cookies from the current request. Here that request is made up,
// but which cookie is sent to which address follows the same rule as a browser.
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => {
    const { jar, path } = request.getStore()!;
    return {
      get: (name: string) => {
        const cookie = jar.get(name);
        return cookie && path.startsWith(cookie.path)
          ? { name, value: cookie.value }
          : undefined;
      },
      set: (name: string, value: string, options: { path: string }) =>
        jar.set(name, { value, path: options.path }),
    };
  },
}));

/** One person's browser, with its own cookies. */
export class Browser {
  cookies: Jar = new Map();

  at<T>(path: string, work: () => Promise<T>) {
    return request.run({ jar: this.cookies, path }, work);
  }

  submit(poll: Partial<actions.NewPoll> = {}) {
    return this.at("/", () =>
      actions.createPoll({
        question: "Where should we have lunch?",
        options: ["Noodles", "Tacos", "The bakery"],
        isPublic: true,
        allowMultiple: false,
        hours: 24,
        password: "",
        ...poll,
      }),
    );
  }

  /** Makes a poll and returns its admin link in two parts. */
  async create(poll: Partial<actions.NewPoll> = {}) {
    const result = await this.submit(poll);
    if ("error" in result) throw new Error(result.error);
    const [, slug, token] = result.adminPath.match(
      /^\/p\/(.+)\/admin\?token=(.+)$/,
    )!;
    return { slug, token };
  }

  /** `ballot` is the ID in the page. Every page load makes a new one. */
  vote(slug: string, choices: number[], ballot: string = randomUUID()) {
    return this.at(`/p/${slug}`, () => actions.vote(slug, ballot, choices));
  }

  async live(
    slug: string,
    token?: string,
  ): Promise<{ status: number; body: Live }> {
    const url = `http://localhost/p/${slug}/live${token ? `?token=${token}` : ""}`;
    const response = await this.at(`/p/${slug}`, () =>
      GET(new Request(url), { params: Promise.resolve({ slug }) }),
    );
    return { status: response.status, body: await response.json() };
  }

  unlock(slug: string, token: string | null, password: string) {
    return this.at(`/p/${slug}/admin`, () =>
      actions.unlock(slug, token, password),
    );
  }
  extend(slug: string, token: string | null, days: 1 | 7) {
    return this.at(`/p/${slug}/admin`, () =>
      actions.extendPoll(slug, token, days),
    );
  }
  end(slug: string, token: string | null) {
    return this.at(`/p/${slug}/admin`, () => actions.endPoll(slug, token));
  }
  delete(slug: string, token: string | null) {
    return this.at(`/p/${slug}/admin`, () => actions.deletePoll(slug, token));
  }
}
