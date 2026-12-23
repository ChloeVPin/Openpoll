"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { createPoll } from "@/app/actions";
import { Menu } from "@/components/menu";
import {
  Asked,
  Foot,
  GrowingField,
  Option,
  Sheet,
  questionStyle,
} from "@/components/sheet";

const MOST = 50;
const PLACEHOLDERS = ["First answer", "Second answer"];

type Row = { id: number; text: string };

/** The list always ends in one empty row, which is how you add an answer. */
function withEmptyRow(rows: Row[]): Row[] {
  const last = rows.at(-1);
  if (rows.length >= 2 && (last?.text === "" || rows.length === MOST))
    return rows;
  return withEmptyRow([
    ...rows,
    { id: Math.max(-1, ...rows.map((row) => row.id)) + 1, text: "" },
  ]);
}

/** Writes a poll on the same sheet that people will answer. */
export function Create() {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [rows, setRows] = useState(() => withEmptyRow([]));
  const [hours, setHours] = useState(24);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [password, setPassword] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [creating, startCreating] = useTransition();

  const form = useRef<HTMLFormElement>(null);
  const fields = () => [...form.current!.querySelectorAll("textarea")];

  const write = (id: number, text: string) =>
    setRows(
      withEmptyRow(rows.map((row) => (row.id === id ? { ...row, text } : row))),
    );
  const remove = (id: number) =>
    setRows(withEmptyRow(rows.filter((row) => row.id !== id)));

  /** Enter goes to the next line. Backspace in an empty answer takes it away. */
  function onKeyDown(
    event: React.KeyboardEvent<HTMLTextAreaElement>,
    row?: Row,
  ) {
    if (event.nativeEvent.isComposing) return;
    const all = fields();
    const position = all.indexOf(event.currentTarget);
    if (event.key === "Enter") {
      event.preventDefault();
      all[position + 1]?.focus();
    }
    if (event.key === "Backspace" && row?.text === "" && !event.repeat) {
      event.preventDefault();
      all[position - 1]?.focus();
      if (rows.length > 2) remove(row.id);
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const options = rows
      .map((row) => row.text)
      .filter((text) => text.trim() !== "");

    startCreating(async () => {
      try {
        const poll = await createPoll({
          question,
          options,
          isPublic,
          allowMultiple,
          hours,
          password: password ?? "",
        });
        if ("adminPath" in poll) return router.push(poll.adminPath);
        setError(poll.error);
        if (!question.trim()) fields()[0].focus();
        else if (options.length < 2)
          fields()
            .find((field) => field.value.trim() === "")
            ?.focus();
      } catch {
        setError(
          "The poll was not saved. Check your connection and try again.",
        );
      }
    });
  }

  return (
    <Sheet>
      <form ref={form} onSubmit={submit} onChange={() => setError("")}>
        <h1 className="sr-only">Make a poll</h1>
        <Asked question={question}>
          <GrowingField
            className={questionStyle(question)}
            aria-label="Question"
            placeholder="Ask a question"
            value={question}
            maxLength={255}
            autoFocus
            onChange={(event) =>
              setQuestion(event.target.value.replace(/\n/g, " "))
            }
            onKeyDown={(event) => onKeyDown(event)}
          />
          <ul>
            {rows.map((row, index) => (
              <Option
                key={row.id}
                action={
                  row.text && (
                    <button
                      type="button"
                      className="option-remove"
                      onClick={() => remove(row.id)}
                    >
                      <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
                        <path
                          d="m1.5 1.5 9 9m0-9-9 9"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                      </svg>
                      <span className="sr-only">Remove {row.text}</span>
                    </button>
                  )
                }
              >
                <GrowingField
                  aria-label={`Answer ${index + 1}`}
                  placeholder={PLACEHOLDERS[index] ?? "Another answer"}
                  value={row.text}
                  maxLength={100}
                  onChange={(event) =>
                    write(row.id, event.target.value.replace(/\n/g, " "))
                  }
                  onKeyDown={(event) => onKeyDown(event, row)}
                />
              </Option>
            ))}
          </ul>
        </Asked>
        <Foot>
          <div className="-mx-3 flex w-full flex-wrap items-center">
            <Menu
              label="How long the poll is open"
              value={hours}
              onChange={setHours}
              items={[
                { value: 1, label: "Open for 1 hour" },
                { value: 24, label: "Open for 1 day" },
                { value: 72, label: "Open for 3 days" },
                { value: 168, label: "Open for 1 week" },
                { value: 336, label: "Open for 2 weeks" },
              ]}
            />
            <Menu
              label="How many answers people can pick"
              value={allowMultiple}
              onChange={setAllowMultiple}
              items={[
                { value: false, label: "Pick one" },
                { value: true, label: "Pick several" },
              ]}
            />
            <Menu
              label="Who sees the result"
              value={isPublic}
              onChange={setIsPublic}
              items={[
                { value: true, label: "Public result" },
                { value: false, label: "Private result" },
              ]}
            />
            {password === null ? (
              <button
                type="button"
                className="button button-quiet mx-0 -my-1"
                onClick={() => setPassword("")}
              >
                Add a password
              </button>
            ) : (
              <input
                type="password"
                autoComplete="new-password"
                aria-label="Password for managing this poll"
                placeholder="Password for managing it"
                className="field mx-3 my-2 w-56"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                onBlur={() => password === "" && setPassword(null)}
                autoFocus
              />
            )}
          </div>
          <button className="button button-main" disabled={creating}>
            {creating ? "Creating" : "Create poll"}
          </button>
          <p role="alert" className="text-ink">
            {error}
          </p>
        </Foot>
      </form>
    </Sheet>
  );
}
