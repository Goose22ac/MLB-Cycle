import { currentUser } from "@/lib/auth";
import { isDate } from "@/lib/clock";
import { PickError, savePicks } from "@/lib/game";
import { body, json, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Bad origin" }, 403);
  const user = await currentUser();
  if (!user) return json({ error: "Sign in to save picks." }, 401);
  const { date, changes } = await body(req);
  if (!isDate(date) || typeof changes !== "object" || !changes) return json({ error: "Bad request" }, 400);
  try {
    return json({ card: await savePicks(user.id, date, changes) });
  } catch (e) {
    if (e instanceof PickError) return json({ error: e.message }, 409);
    throw e;
  }
}
