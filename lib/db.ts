// Database access. Production uses Postgres through DATABASE_URL (for example a
// free Neon database from the Vercel Marketplace). Without DATABASE_URL, a
// local embedded Postgres (PGlite) is used, stored in PGLITE_DIR or in memory.

type Row = Record<string, any>;
interface Driver {
  query<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]>;
}

const SCHEMA = `
create table if not exists users (
  id serial primary key,
  username text not null unique,
  display text not null,
  pass_hash text not null,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  user_id integer not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists slates (
  date text primary key,
  data jsonb not null,
  loaded_at timestamptz not null
);
create table if not exists picks (
  user_id integer not null references users(id) on delete cascade,
  date text not null,
  slot text not null,
  player_id integer not null,
  team_id integer not null,
  game_pk integer not null,
  picked_at timestamptz not null,
  primary key (user_id, date, slot)
);
create table if not exists days (
  date text primary key,
  scored_at timestamptz not null,
  lines jsonb not null
);
create table if not exists results (
  user_id integer not null references users(id) on delete cascade,
  date text not null,
  full_card boolean not null,
  base integer not null,
  early integer not null,
  perfect boolean not null,
  subtotal integer not null,
  streak integer not null,
  multiplier numeric(4,2) not null,
  total integer not null,
  detail jsonb not null,
  scored_at timestamptz not null,
  primary key (user_id, date)
);
create index if not exists results_date_total on results (date, total desc);
create table if not exists practice_days (
  date text primary key,
  slate jsonb not null,
  lines jsonb not null,
  loaded_at timestamptz not null
);
`;

const g = globalThis as unknown as { __mlbDb?: Promise<Driver> };

async function connect(): Promise<Driver> {
  const url = process.env.DATABASE_URL;
  let driver: Driver;
  if (url) {
    const postgres = (await import("postgres")).default;
    const sql = postgres(url, { ssl: url.includes("localhost") ? false : "require", max: 5, idle_timeout: 20, prepare: false });
    driver = { query: async (text, params = []) => (await sql.unsafe(text, params as any[])) as any };
  } else {
    if (process.env.VERCEL_ENV === "production") throw new Error("DATABASE_URL is not set");
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite(process.env.PGLITE_DIR || undefined);
    driver = { query: async (text, params = []) => (await db.query(text, params as any[])).rows as any };
  }
  for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) await driver.query(stmt);
  return driver;
}

export function db(): Promise<Driver> {
  if (!g.__mlbDb) g.__mlbDb = connect().catch((e) => { g.__mlbDb = undefined; throw e; });
  return g.__mlbDb;
}

export async function q<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await db()).query<T>(text, params);
}

/** Only for tests: start over with a fresh in-memory database. */
export function resetDbForTests() {
  g.__mlbDb = undefined;
}
