import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export type ColoringCategory =
  | 'Animals'
  | 'Cars'
  | 'Nature'
  | 'Fantasy'
  | 'Mandalas'
  | 'Dinosaurs';

export type ColoringComplexity = 'easy' | 'medium' | 'detailed';

export interface StoredPage {
  id: string;
  userId: string;
  title: string;
  category: ColoringCategory;
  complexity: ColoringComplexity;
  prompt: string;
  svg: string;
  createdAt: string;
}

export interface StoredBook {
  id: string;
  userId: string;
  title: string;
  subtitle: string;
  paperSize: 'letter' | 'a4';
  includeCover: boolean;
  pageIds: string[];
  updatedAt: string;
  createdAt: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  pages: StoredPage[];
  books: StoredBook[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'inkpress-db.json');

// Use SESSION_SECRET from env when provided; otherwise generate a strong ephemeral process key
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

let writeQueue: Promise<void> = Promise.resolve();

async function ensureDbFile(): Promise<DatabaseSchema> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      pages: Array.isArray(parsed.pages) ? parsed.pages : [],
      books: Array.isArray(parsed.books) ? parsed.books : [],
    };
  } catch {
    const empty: DatabaseSchema = { users: [], pages: [], books: [] };
    await fs.writeFile(DB_FILE, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
}

export async function readDb(): Promise<DatabaseSchema> {
  await writeQueue;
  return ensureDbFile();
}

export function mutateDb<T>(mutator: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const next = writeQueue.then(async () => {
    const db = await ensureDbFile();
    const result = await mutator(db);
    const tempFile = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tempFile, JSON.stringify(db, null, 2), 'utf8');
    await fs.rename(tempFile, DB_FILE);
    return result;
  });
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const { hash } = hashPassword(password, storedSalt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createAuthToken(user: PublicUser): string {
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyAuthToken(token: string): { sub: string; email: string; name: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
      name?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.email || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return {
      sub: parsed.sub,
      email: parsed.email,
      name: parsed.name || 'Artist',
    };
  } catch {
    return null;
  }
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}
