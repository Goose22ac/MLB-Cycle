import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { q } from "./db";

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
export const SESSION_COOKIE = "mlbc_session";
const SESSION_DAYS = 60;

export interface User {
  id: number;
  username: string;
  display: string;
}

export function validUsername(name: string): string | null {
  const n = name.trim();
  if (!/^[A-Za-z0-9_]{3,20}$/.test(n)) return "Use 3 to 20 letters, numbers or underscores.";
  return null;
}

export function validPassword(pw: string): string | null {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (pw.length > 200) return "That password is too long.";
  return null;
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function checkPassword(pw: string, stored: string): Promise<boolean> {
  const [, saltHex, keyHex] = stored.split("$");
  if (!saltHex || !keyHex) return false;
  const key = await scrypt(pw, Buffer.from(saltHex, "hex"), 64);
  const want = Buffer.from(keyHex, "hex");
  return want.length === key.length && timingSafeEqual(want, key);
}

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createUser(username: string, pw: string): Promise<User> {
  const display = username.trim();
  const rows = await q<User>(
    "insert into users (username, display, pass_hash) values ($1, $2, $3) on conflict (username) do nothing returning id, username, display",
    [display.toLowerCase(), display, await hashPassword(pw)],
  );
  if (!rows[0]) throw new Error("taken");
  return rows[0];
}

export async function verifyLogin(username: string, pw: string): Promise<User | null> {
  const rows = await q<User & { pass_hash: string }>("select id, username, display, pass_hash from users where username = $1", [username.trim().toLowerCase()]);
  const u = rows[0];
  if (!u) {
    await hashPassword(pw); // same work either way, so timing does not reveal which names exist
    return null;
  }
  if (!(await checkPassword(pw, u.pass_hash))) return null;
  return { id: u.id, username: u.username, display: u.display };
}

export async function startSession(userId: number): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await q("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, $3)", [hashToken(token), userId, expires.toISOString()]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await q<User>(
    "select u.id, u.username, u.display from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()",
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await q("delete from sessions where token_hash = $1", [hashToken(token)]);
  jar.delete(SESSION_COOKIE);
}
