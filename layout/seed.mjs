import fs from "node:fs";
const dir = process.argv[2], base = process.argv[3] || "http://localhost:3100";
const lines = [];
for (const f of fs.readdirSync(dir).filter(f => f.startsWith("boxscore"))) {
  const b = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8"));
  for (const side of ["away", "home"]) for (const p of Object.values(b.teams[side].players)) {
    const s = p.stats.batting; if (!s || !s.plateAppearances) continue;
    lines.push({ id: p.person.id, name: p.person.fullName, h: s.hits, d: s.doubles, t: s.triples, hr: s.homeRuns, bb: s.baseOnBalls });
  }
}
const by = (f) => lines.filter(f);
const singles = by(l => l.h - l.d - l.t - l.hr > 0), dbl = by(l => l.d > 0), tri = by(l => l.t > 0), hr = by(l => l.hr > 0), bb = by(l => l.bb > 0), zero = by(l => l.h === 0 && l.bb === 0);
const users = [
  ["Angus", [singles[0], dbl[1], tri[0], hr[2], bb[3]]],
  ["DingerDan", [singles[5], dbl[3], zero[2], hr[0], null]],
  ["Christopher_Longnam", [zero[0], dbl[5], tri[1] ?? zero[5], hr[4], bb[8]]],
  ["bpgreen", [singles[9], zero[3], zero[4], hr[6], null]],
  ["cycle_chaser_2026", [singles[12], dbl[8], zero[7], zero[8], bb[10]]],
];
const slots = ["1B", "2B", "3B", "HR", "BB"];
for (const [u, picks] of users) {
  const r = await fetch(`${base}/api/auth/signup`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: u, password: "testpass123" }) });
  const cookie = (r.headers.get("set-cookie") || "").split(";")[0];
  const changes = {};
  picks.forEach((p, i) => { if (p) changes[slots[i]] = p.id; });
  const pr = await fetch(`${base}/api/picks`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ date: "2026-08-15", changes }) });
  console.log(u, r.status, pr.status, (await pr.text()).slice(0, 120));
  if (u === "Angus") fs.writeFileSync("layout/cookie.txt", cookie);
}
// an account with no picks, for the empty card and the search list
{
  const r = await fetch(`${base}/api/auth/signup`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "NewPlayer", password: "testpass123" }) });
  fs.writeFileSync("layout/cookie-new.txt", (r.headers.get("set-cookie") || "").split(";")[0]);
  console.log("NewPlayer", r.status);
}
