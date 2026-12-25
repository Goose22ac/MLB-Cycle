import { createUser, startSession, validPassword, validUsername } from "@/lib/auth";
import { body, json, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Bad origin" }, 403);
  const { username = "", password = "" } = await body(req);
  const bad = validUsername(String(username)) ?? validPassword(String(password));
  if (bad) return json({ error: bad }, 400);
  try {
    const user = await createUser(String(username), String(password));
    await startSession(user.id);
    return json({ ok: true });
  } catch (e) {
    if ((e as Error).message === "taken") return json({ error: "That name is taken." }, 409);
    throw e;
  }
}
