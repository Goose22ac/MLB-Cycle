// Best practice score per day, kept only in this browser (never sent to the server).
const KEY = "mlbcycle-practice";

export function readPlayed(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function savePlayed(date: string, total: number) {
  try {
    const all = readPlayed();
    if (all[date] == null || total > all[date]) all[date] = total;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // storage blocked: nothing to do
  }
}
