import { startSession, verifyLogin } from "@/lib/auth";
import { body, json, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Bad origin" }, 403);
  const { username = "", password = "" } = await body(req);
  const user = await verifyLogin(String(username), String(password));
  if (!user) return json({ error: "That name and password don't match." }, 401);
  await startSession(user.id);
  return json({ ok: true });
}
