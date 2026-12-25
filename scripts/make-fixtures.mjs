// Builds saved MLB Stats API responses for Sat Aug 15, 2026 from the replay
// data (checked against MLB's box scores), so the whole game can be tested
// offline. Usage: node scripts/make-fixtures.mjs <replay-page.html> <outdir>
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const [, , src, out] = process.argv;
const html = readFileSync(src, "utf8");
const D = JSON.parse(html.match(/const D=(\{.*?\});\n/s)[1]);
const date = "2026-08-15";
// gamePk, first pitch (UTC), away id/abbr, home id/abbr (from the MLB schedule for that day)
const games = [
  [824239, "2026-08-15T17:10:00Z", 145, "CWS", 116, "DET"],
  [824644, "2026-08-15T18:20:00Z", 138, "STL", 112, "CHC"],
  [822775, "2026-08-15T19:07:00Z", 147, "NYY", 141, "TOR"],
  [823184, "2026-08-15T20:05:00Z", 115, "COL", 137, "SF"],
  [823588, "2026-08-15T20:10:00Z", 120, "WSH", 121, "NYM"],
  [822941, "2026-08-15T22:10:00Z", 110, "BAL", 139, "TB"],
  [824480, "2026-08-15T22:40:00Z", 146, "MIA", 113, "CIN"],
  [824400, "2026-08-15T23:10:00Z", 135, "SD", 114, "CLE"],
  [824157, "2026-08-15T23:10:00Z", 136, "SEA", 117, "HOU"],
  [823671, "2026-08-15T23:10:00Z", 143, "PHI", 142, "MIN"],
  [823347, "2026-08-15T23:15:00Z", 111, "BOS", 134, "PIT"],
  [824884, "2026-08-15T23:15:00Z", 109, "AZ", 144, "ATL"],
  [823914, "2026-08-15T23:15:00Z", 158, "MIL", 119, "LAD"],
  [823990, "2026-08-16T01:38:00Z", 118, "KC", 108, "LAA"],
  [824966, "2026-08-16T01:40:00Z", 140, "TEX", 133, "ATH"],
];
const dir = path.join(out, date);
mkdirSync(dir, { recursive: true });
const status = { abstractGameState: "Final", codedGameState: "F", detailedState: "Final" };
writeFileSync(path.join(dir, "schedule.json"), JSON.stringify({
  dates: [{ date, games: games.map(([pk, t, aid, aab, hid, hab]) => ({
    gamePk: pk, gameType: "R", gameDate: t, officialDate: date, status,
    teams: { away: { team: { id: aid, abbreviation: aab } }, home: { team: { id: hid, abbreviation: hab } } },
  })) }],
}));
const byTeam = {};
for (const [id, name, team, h, d, t, hr, bb] of D.players) (byTeam[team] ??= []).push({ id, name, h, d, t, hr, bb });
let fakeId = 900000;
for (const [pk, , aid, aab, hid, hab] of games) {
  const side = (id, ab) => {
    const players = {};
    for (const p of byTeam[ab]) players["ID" + p.id] = { person: { id: p.id, fullName: p.name }, stats: { batting: { hits: p.h, doubles: p.d, triples: p.t, homeRuns: p.hr, baseOnBalls: p.bb, plateAppearances: Math.max(1, p.h + p.bb + 2) } } };
    players["ID" + (fakeId)] = { person: { id: fakeId, fullName: `${ab} Starting Pitcher` }, stats: { batting: {} } };
    return { team: { id, abbreviation: ab }, players };
  };
  writeFileSync(path.join(dir, `boxscore-${pk}.json`), JSON.stringify({ teams: { away: side(aid, aab), home: side(hid, hab) } }));
  for (const [id, ab] of [[aid, aab], [hid, hab]]) {
    const roster = byTeam[ab].map((p) => ({ person: { id: p.id, fullName: p.name }, position: { type: "Outfielder", abbreviation: "OF" } }));
    roster.push({ person: { id: fakeId++, fullName: `${ab} Starting Pitcher` }, position: { type: "Pitcher", abbreviation: "P" } });
    writeFileSync(path.join(dir, `roster-${id}.json`), JSON.stringify({ roster }));
  }
}
console.log("wrote", dir);
