/**
 * A throwaway database that behaves like a Supabase project: Postgres, PostgREST
 * and a gateway that swaps API keys for roles. Nothing is installed on the
 * system. The first run downloads the programs into node_modules/.cache.
 *
 * `npm test` starts it by itself. `npm run db` keeps one open for `npm run dev`.
 */
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { createHash, createHmac } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer, request } from "node:http";
import { createServer as createSocket, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";

const ROOT = join(import.meta.dirname, "..");
const CACHE = join(ROOT, "node_modules/.cache/openpoll");
const MIGRATIONS = join(ROOT, "supabase/migrations");

const POSTGRES = "17.12.0-beta.19";
const POSTGREST = "v16.8";
const POSTGREST_BUILDS: Record<string, [name: string, sha256: string]> = {
  "darwin-arm64": [
    "macos-aarch64",
    "44d414776e6f3f2ee0082557e7bfbc63fbebe258431a6de6a71d4d010033bcad",
  ],
  "darwin-x64": [
    "macos-x86-64",
    "0fbb5c8aa4f39a531be85774ef29eaafa1b21c600f2262e234ffbfdb4b36a1e0",
  ],
  "linux-arm64": [
    "linux-static-aarch64",
    "1503b44f19e306e1419360db2c3ad2cf114f4b5bab64b269b87ed1e9b7ee3d38",
  ],
  "linux-x64": [
    "linux-static-x86-64",
    "b71a3d14938c9539d04080d14ecfb21bf2ee010feb8f20261abd38eabcaf2fac",
  ],
};

export const PUBLISHABLE_KEY = "sb_publishable_test";
export const SECRET_KEY = "sb_secret_test";

/** The roles of a Supabase project, with the defaults that would hide a missing
 * line in the migration: new tables are open to everyone except the server. */
const SUPABASE_ROLES = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create role authenticator login noinherit;
  grant anon, authenticated, service_role to authenticator;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

async function download() {
  const platform = `${process.platform}-${process.arch}`;
  const build = POSTGREST_BUILDS[platform];
  if (!build) throw new Error(`The test database does not run on ${platform}.`);

  const postgres = join(
    CACHE,
    "node_modules/@embedded-postgres",
    platform,
    "native",
  );
  const postgrest = join(CACHE, `postgrest-${POSTGREST}`);
  mkdirSync(postgrest, { recursive: true });

  if (!existsSync(postgres)) {
    console.log("Downloading Postgres for the tests (first run only)...");
    execFileSync(
      "npm",
      [
        "install",
        "--prefix",
        CACHE,
        "--no-save",
        "--no-audit",
        "--no-fund",
        `@embedded-postgres/${platform}@${POSTGRES}`,
      ],
      { stdio: "inherit" },
    );
  }

  if (!existsSync(join(postgrest, "postgrest"))) {
    console.log("Downloading PostgREST for the tests (first run only)...");
    const [name, sha256] = build;
    const response = await fetch(
      `https://github.com/PostgREST/postgrest/releases/download/${POSTGREST}/postgrest-${POSTGREST}-${name}.tar.xz`,
    );
    if (!response.ok)
      throw new Error(`PostgREST download failed: ${response.status}`);
    const archive = Buffer.from(await response.arrayBuffer());
    if (createHash("sha256").update(archive).digest("hex") !== sha256) {
      throw new Error("The PostgREST download does not match its checksum.");
    }
    writeFileSync(join(postgrest, "archive.tar.xz"), archive);
    execFileSync("tar", ["-xf", "archive.tar.xz"], { cwd: postgrest });
  }

  return { postgres, postgrest: join(postgrest, "postgrest") };
}

function freePort() {
  return new Promise<number>((resolve) => {
    const socket = createSocket().listen(0, "127.0.0.1", () => {
      const { port } = socket.address() as AddressInfo;
      socket.close(() => resolve(port));
    });
  });
}

/** Tries again until it works, for programs that need a moment to start. */
async function until<T>(attempt: () => Promise<T>): Promise<T> {
  for (let tries = 0; ; tries++) {
    try {
      return await attempt();
    } catch (error) {
      if (tries === 100) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

function signRole(role: string, secret: string) {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ role })}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

export async function startDatabase({
  migrations = MIGRATIONS,
  port = 0,
} = {}) {
  const programs = await download();
  const data = mkdtempSync(join(tmpdir(), "openpoll-db-"));
  const running: ChildProcess[] = [];

  const run = (
    program: string,
    args: string[],
    env: Record<string, string> = {},
  ) => {
    const child = spawn(program, args, {
      env: { ...process.env, ...env },
      stdio: ["ignore", "ignore", "pipe"],
    });
    let log = "";
    child.stderr!.on("data", (chunk) => (log = (log + chunk).slice(-4000)));
    child.on(
      "exit",
      (code) => code && console.error(`${program} stopped (${code}):\n${log}`),
    );
    running.push(child);
    return child;
  };

  // Postgres
  const postgresPort = await freePort();
  const cluster = join(data, "cluster");
  execFileSync(
    join(programs.postgres, "bin/initdb"),
    [
      "-D",
      cluster,
      "-U",
      "postgres",
      "-A",
      "trust",
      "-E",
      "UTF8",
      "--locale=C",
    ],
    { stdio: "ignore" },
  );
  run(join(programs.postgres, "bin/postgres"), [
    "-D",
    cluster,
    "-p",
    String(postgresPort),
    "-c",
    "listen_addresses=127.0.0.1",
    "-c",
    "unix_socket_directories=",
    "-c",
    "fsync=off",
  ]);
  const sql = await until(async () => {
    const client = new pg.Client({
      host: "127.0.0.1",
      port: postgresPort,
      user: "postgres",
      database: "postgres",
    });
    await client.connect();
    return client;
  });
  await sql.query(SUPABASE_ROLES);
  for (const file of readdirSync(migrations)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    await sql.query(readFileSync(join(migrations, file), "utf8"));
  }

  // PostgREST, with the row limit Supabase sets by default
  const postgrestPort = await freePort();
  const jwtSecret = "a secret that only exists while this test database runs";
  run(programs.postgrest, [], {
    PGRST_DB_URI: `postgres://authenticator@127.0.0.1:${postgresPort}/postgres`,
    PGRST_DB_SCHEMAS: "public",
    PGRST_DB_ANON_ROLE: "anon",
    PGRST_DB_MAX_ROWS: "1000",
    PGRST_JWT_SECRET: jwtSecret,
    PGRST_SERVER_HOST: "127.0.0.1",
    PGRST_SERVER_PORT: String(postgrestPort),
    DYLD_LIBRARY_PATH: join(programs.postgres, "lib"), // libpq, for the macOS build
  });
  await until(async () => {
    const response = await fetch(`http://127.0.0.1:${postgrestPort}/`);
    if (!response.ok) throw new Error(`PostgREST answered ${response.status}`);
  });

  // The gateway: checks the key and passes the request on as that key's role
  const roles: Record<string, string> = {
    [PUBLISHABLE_KEY]: signRole("anon", jwtSecret),
    [SECRET_KEY]: signRole("service_role", jwtSecret),
  };
  const gateway = createServer((incoming, outgoing) => {
    const role = roles[String(incoming.headers.apikey)];
    if (!role || !incoming.url?.startsWith("/rest/v1/")) {
      outgoing.writeHead(role ? 404 : 401, {
        "content-type": "application/json",
      });
      outgoing.end(
        JSON.stringify({ message: role ? "Not found" : "Invalid API key" }),
      );
      return;
    }
    const forwarded = request(
      {
        host: "127.0.0.1",
        port: postgrestPort,
        method: incoming.method,
        path: incoming.url.slice("/rest/v1".length),
        headers: { ...incoming.headers, authorization: `Bearer ${role}` },
      },
      (answer) => {
        outgoing.writeHead(answer.statusCode!, answer.headers);
        answer.pipe(outgoing);
      },
    );
    forwarded.on("error", () => outgoing.destroy());
    incoming.pipe(forwarded);
  });
  await new Promise<void>((resolve) =>
    gateway.listen(port, "127.0.0.1", resolve),
  );

  return {
    url: `http://127.0.0.1:${(gateway.address() as AddressInfo).port}`,
    /** A direct connection as the database owner, to set up and check tests. */
    postgres: {
      host: "127.0.0.1",
      port: postgresPort,
      user: "postgres",
      database: "postgres",
    },
    async stop() {
      gateway.closeAllConnections();
      gateway.close();
      await sql.end();
      for (const child of running.reverse()) {
        child.removeAllListeners("exit");
        const exited = new Promise((resolve) => child.once("exit", resolve));
        child.kill("SIGINT");
        await exited;
      }
      rmSync(data, { recursive: true, force: true });
    },
  };
}

/** Vitest calls this once, before the tests. */
export default async function setup() {
  const database = await startDatabase();
  process.env.SUPABASE_URL = database.url;
  process.env.SUPABASE_SECRET_KEY = SECRET_KEY;
  process.env.TEST_POSTGRES = JSON.stringify(database.postgres);
  return database.stop;
}

if (process.argv[1] === import.meta.filename) {
  const database = await startDatabase({ port: 54321 });
  console.log(`A throwaway database is running. Put this in .env.local:

SUPABASE_URL=${database.url}
SUPABASE_SECRET_KEY=${SECRET_KEY}

Everything in it is gone when you stop it with Ctrl+C.`);
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => database.stop().then(() => process.exit()));
  }
}
