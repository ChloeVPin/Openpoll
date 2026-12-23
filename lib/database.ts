import { createClient, type PostgrestError } from "@supabase/supabase-js";

const SETTINGS = ["SUPABASE_URL", "SUPABASE_SECRET_KEY"] as const;

/**
 * The only way to the database. The secret key may read and write everything,
 * so this file must never be imported by a client component.
 */
export function database() {
  const [url, key] = SETTINGS.map((name) => process.env[name]?.trim() ?? "");
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** Says in plain words what to fix, for the person who runs this copy. */
export function explain(error: PostgrestError): string {
  console.error("Database error:", error);

  // The table or function is missing
  if (["PGRST202", "PGRST205", "42P01", "42883"].includes(error.code)) {
    return "The database is empty. Run the file in supabase/migrations in your Supabase project, then try again.";
  }
  // The key is unknown, or it is the publishable one
  if (
    ["PGRST301", "42501"].includes(error.code) ||
    /api key/i.test(error.message)
  ) {
    return "Supabase refused the key. Check that SUPABASE_SECRET_KEY is the secret key of this project.";
  }
  if (/fetch failed/i.test(error.message)) {
    return "Supabase did not answer. Check SUPABASE_URL, and that the project is running.";
  }
  return "The database could not do that. The server log has the details.";
}

let ready = false;

/** What still has to be set up, or null. Asks the database until it works once. */
export async function setupProblem(): Promise<string | null> {
  if (ready) return null;

  const missing = SETTINGS.filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) {
    return `${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} missing. Add ${missing.length > 1 ? "them" : "it"} to .env.local or your host's settings, then start Openpoll again.`;
  }
  if (!URL.canParse(process.env.SUPABASE_URL!.trim())) {
    return "SUPABASE_URL is not a web address. It looks like https://abcdefgh.supabase.co.";
  }

  const { error } = await database().from("polls").select("id").limit(1);
  if (error) return explain(error);

  ready = true;
  return null;
}
