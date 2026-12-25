import { isDate } from "@/lib/clock";
import { body, json, sameOrigin } from "@/lib/http";
import { PracticeError, scorePractice } from "@/lib/practice";

// Scores a practice card. No account needed, and nothing is saved.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Bad origin" }, 403);
  const { date, picks } = await body(req);
  if (!isDate(date) || typeof picks !== "object" || !picks) return json({ error: "Bad request" }, 400);
  try {
    return json(await scorePractice(date, picks));
  } catch (e) {
    if (e instanceof PracticeError) return json({ error: e.message }, 409);
    throw e;
  }
}
