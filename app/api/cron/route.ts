// Runs once a day (see vercel.json): scores any finished days and loads today's
// games. Vercel sends CRON_SECRET as a bearer token; anyone else is refused.
import { gameDay } from "@/lib/clock";
import { getSlate, scorePending } from "@/lib/game";
import { json } from "@/lib/http";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "Unauthorized" }, 401);
  const scored = await scorePending();
  const slate = await getSlate(gameDay(), { refresh: true });
  return json({ scored, today: slate.date, games: slate.games.length, hitters: slate.hitters.length });
}
