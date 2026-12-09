import { sql } from "@vercel/postgres";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Job, Listing, WorkspaceStats } from "./types";

export interface Database {
  jobs: Job[];
  listings: Listing[];
}

// Połączenie pochodzi z Neon (POSTGRES_URL, pulowane).
const USE_POSTGRES = Boolean(process.env.POSTGRES_URL);
const WORKSPACE_ID = 1;

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "studio.json");

function emptyDb(): Database {
  return { jobs: [], listings: [] };
}

type LegacyJob = Job & { creditsUsed?: number };

function stripLegacyFields(job: LegacyJob): Job {
  const clean = { ...job };
  delete clean.creditsUsed;
  return clean;
}

function parseWorkspace(value: unknown): Database {
  const workspace = value as { jobs?: unknown; listings?: unknown } | null;
  const jobs = workspace?.jobs;
  if (!Array.isArray(jobs)) {
    console.error("studio workspace is not a studio workspace; starting from an empty workspace.");
    return emptyDb();
  }
  const listings = Array.isArray(workspace?.listings) ? (workspace.listings as Listing[]) : [];
  return { jobs: (jobs as LegacyJob[]).map(stripLegacyFields), listings };
}

let tableEnsured: Promise<void> | null = null;

function ensureTable(): Promise<void> {
  if (!tableEnsured) {
    tableEnsured = sql`
      CREATE TABLE IF NOT EXISTS studio_workspace (
        id integer PRIMARY KEY,
        data jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `.then(
      () => undefined,
      (error: unknown) => {
        tableEnsured = null;
        throw error;
      }
    );
  }
  return tableEnsured;
}

async function loadPostgresDb(): Promise<Database> {
  await ensureTable();
  const { rows } = await sql`SELECT data FROM studio_workspace WHERE id = ${WORKSPACE_ID}`;
  if (rows.length === 0) return emptyDb();
  return parseWorkspace(rows[0].data);
}

async function savePostgresDb(db: Database): Promise<void> {
  await ensureTable();
  await sql`
    INSERT INTO studio_workspace (id, data, updated_at)
    VALUES (${WORKSPACE_ID}, ${JSON.stringify(db)}::jsonb, now())
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
  `;
}

async function quarantine(reason: string): Promise<void> {
  const target = `${DB_FILE}.corrupt-${new Date().toISOString().replace(/[:.]/g, "-")}.bak`;
  try {
    await fs.rename(DB_FILE, target);
    console.error(`studio.json is ${reason}: moved to ${path.basename(target)} and started from an empty workspace.`);
  } catch (error) {
    console.error(`studio.json is ${reason} and could not be backed up; starting from an empty workspace.`, error);
  }
}

async function loadFileDb(): Promise<Database> {
  let raw: string;
  try {
    raw = await fs.readFile(DB_FILE, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyDb();
    throw error;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    await quarantine("not valid JSON");
    return emptyDb();
  }
  const workspace = parsed as { jobs?: unknown; listings?: unknown } | null;
  if (!Array.isArray(workspace?.jobs)) {
    await quarantine("not a studio workspace");
    return emptyDb();
  }
  return parseWorkspace(parsed);
}

async function saveFileDb(db: Database): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const temp = `${DB_FILE}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(temp, DB_FILE);
}

async function loadDb(): Promise<Database> {
  return USE_POSTGRES ? loadPostgresDb() : loadFileDb();
}

async function saveDb(db: Database): Promise<void> {
  if (USE_POSTGRES) await savePostgresDb(db);
  else await saveFileDb(db);
}

let writeChain: Promise<unknown> = Promise.resolve();

export function withDb<T>(mutate: (db: Database) => T | Promise<T>): Promise<T> {
  const run = writeChain.then(async () => {
    const db = await loadDb();
    const result = await mutate(db);
    await saveDb(db);
    return result;
  });
  writeChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export function readDb<T>(read: (db: Database) => T): Promise<T> {
  return loadDb().then(read);
}

export function statsOf(db: Database): WorkspaceStats {
  return {
    jobs: db.jobs.length,
    versions: db.jobs.reduce((total, job) => total + job.versions.length, 0),
    published: db.jobs.filter((job) => job.publish !== null).length,
  };
}

export async function findJob(id: string): Promise<Job | null> {
  const db = await loadDb();
  return db.jobs.find((job) => job.id === id) ?? null;
}

export async function findPublished(slug: string): Promise<{ job: Job; versionNumber: number } | null> {
  const db = await loadDb();
  const job = db.jobs.find((entry) => entry.publish?.slug === slug);
  if (!job || !job.publish) return null;
  return { job, versionNumber: job.publish.version };
}

export async function findListing(id: string): Promise<Listing | null> {
  const db = await loadDb();
  return db.listings.find((listing) => listing.id === id) ?? null;
}

export async function findListingBySlug(slug: string): Promise<Listing | null> {
  const db = await loadDb();
  return db.listings.find((listing) => listing.slug === slug) ?? null;
}

export function newId(): string {
  return randomUUID().replace(/-/g, "").slice(0, 12);
}

export function nowIso(): string {
  return new Date().toISOString();
}
