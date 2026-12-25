// Builds saved MLB Stats API responses for two real spring training days, so
// SLATE_MODE=spring can be tested offline. Usage: node scripts/make-spring-fixtures.mjs <outdir>
//
// Sun Mar 1, 2026: the real 16-game spring schedule (two ties, Atlanta and
// Cleveland in split squads). Batting lines are real for five teams in three
// games: TB @ ATL, ATL @ MIN (tie) and TOR @ DET (tie). They come from the MLB
// Stats API (box score for ATL @ MIN, per-player day stats for the rest), and each
// team's hits match MLB's line score. The other 13 games have no box score file.
// Rosters: Atlanta's is its real roster list for that day; the other four teams'
// roster files just hold the players who batted. Each Atlanta box score also lists
// Atlanta's whole camp (non-roster invitees and minor leaguers included), like the
// real ones do.
//
// Wed Mar 4, 2026: the real 20-game schedule, with Detroit playing Panama at home
// and the Dominican Republic away (a tie) in exhibitions. No box scores.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const out = process.argv[2] ?? "fixtures";
const FINAL = { abstractGameState: "Final", codedGameState: "F", detailedState: "Final" };
const team = (id, abbreviation, sport = 1) => ({ team: { id, abbreviation, sport: { id: sport } } });
const game = (gamePk, gameType, gameDate, officialDate, away, home, isTie = false) =>
  ({ gamePk, gameType, gameDate, officialDate, status: FINAL, teams: { away, home }, isTie });
const write = (date, file, obj) => {
  mkdirSync(path.join(out, date), { recursive: true });
  writeFileSync(path.join(out, date, file), JSON.stringify(obj));
};

/* ---------- Sun Mar 1, 2026 ---------- */
const D1 = "2026-03-01";
const T = {
  BAL: team(110, "BAL"), BOS: team(111, "BOS"), PIT: team(134, "PIT"), STL: team(138, "STL"), TOR: team(141, "TOR"),
  DET: team(116, "DET"), TB: team(139, "TB"), ATL: team(144, "ATL"), MIN: team(142, "MIN"), MIA: team(146, "MIA"),
  WSH: team(120, "WSH"), NYY: team(147, "NYY"), PHI: team(143, "PHI"), HOU: team(117, "HOU"), NYM: team(121, "NYM"),
  COL: team(115, "COL"), CLE: team(114, "CLE"), LAA: team(108, "LAA"), LAD: team(119, "LAD"), CIN: team(113, "CIN"),
  ATH: team(133, "ATH"), SD: team(135, "SD"), SF: team(137, "SF"), CWS: team(145, "CWS"), CHC: team(112, "CHC"),
  MIL: team(158, "MIL"), KC: team(118, "KC"), AZ: team(109, "AZ"), TEX: team(140, "TEX"), SEA: team(136, "SEA"),
};
const s1 = (pk, t, a, h, tie) => game(pk, "S", `2026-03-01T${t}:00Z`, D1, T[a], T[h], tie);
write(D1, "schedule.json", { dates: [{ date: D1, games: [
  s1(831638, "18:05", "BAL", "BOS"), s1(831477, "18:05", "PIT", "STL"), s1(831639, "18:05", "TOR", "DET", true),
  s1(831585, "18:05", "TB", "ATL"), s1(831531, "18:05", "ATL", "MIN", true), s1(831475, "18:05", "MIA", "WSH"),
  s1(831578, "18:05", "NYY", "PHI"), s1(831579, "18:10", "HOU", "NYM"), s1(831867, "20:05", "COL", "CLE"),
  s1(831827, "20:05", "LAA", "LAD"), s1(831899, "20:05", "CIN", "ATH"), s1(831768, "20:05", "SD", "SF"),
  s1(831914, "20:05", "CWS", "CHC"), s1(831794, "20:05", "MIL", "KC"), s1(831888, "20:10", "CLE", "AZ"),
  s1(831721, "20:10", "TEX", "SEA"),
] }] });

// id|name|PA|H|2B|3B|HR|BB from the MLB Stats API for Mar 1, 2026
const LINES = {
  "ATL-831531": `
622761|Jorge Mateo|3|0|0|0|0|0
811764|Cody Miller|2|1|0|0|0|0
676551|Brewer Hicklen|2|1|0|0|1|0
822676|Alex Lodise|1|0|0|0|0|0
663897|Luke Williams|3|0|0|0|0|0
692371|Lizandro Espinoza|2|0|0|0|0|0
808535|John Gil|3|1|0|0|1|1
689878|Colin Burgess|1|0|0|0|0|0
663536|Tristin English|2|1|0|0|0|1
803475|Colby Jones|1|0|0|0|0|0
665856|Jair Camargo|3|0|0|0|0|0
668845|Aaron Schunk|2|0|0|0|0|0
686541|Drew Compton|2|0|0|0|0|0
680577|DaShawn Keirsey Jr.|2|0|0|0|0|0
640492|José Azócar|2|0|0|0|0|0
689688|Ethan Workinger|2|1|1|0|0|1
826928|Owen Carey|2|0|0|0|0|0
`,
  "ATL-831585": `
807080|Eric Hartman|1|1|0|0|0|0
592325|Ben Gamel|3|1|0|0|1|0
671739|Michael Harris II|3|1|0|0|0|0
663586|Austin Riley|3|1|0|0|1|0
642201|Eli White|3|1|0|0|0|0
686948|Drake Baldwin|4|0|0|0|0|0
802117|Patrick Clohisy|1|0|0|0|0|0
643289|Mauricio Dubón|2|0|0|0|0|0
571657|Kyle Farmer|3|0|0|0|0|1
677954|Jordan Groshans|1|0|0|0|0|0
805347|Jim Jarvis|2|0|0|0|0|0
506702|Sandy León|0|0|0|0|0|0
621566|Matt Olson|3|0|0|0|0|0
829053|Diego Tornes|1|0|0|0|0|1
680672|Luke Waddell|1|0|0|0|0|1
689172|Brett Wisely|0|0|0|0|0|0
573262|Mike Yastrzemski|3|0|0|0|0|1
`,
  MIN: `
668885|Austin Martin|2|1|0|0|0|0
691181|Emmanuel Rodriguez|2|1|0|0|0|0
605137|Josh Bell|3|1|0|0|0|0
807712|Luke Keaschall|3|1|0|0|0|0
663616|Trevor Larnach|3|1|0|0|0|0
605170|Victor Caratini|2|0|0|0|0|0
665019|Kody Clemens|3|0|0|0|0|0
701785|Kaelen Culpepper|1|0|0|0|0|0
693459|Kyler Fedko|1|0|0|0|0|0
694224|Gabriel Gonzalez|2|0|0|0|0|1
656484|Tristan Gray|2|0|0|0|0|0
656577|Alex Jackson|2|0|0|0|0|0
668952|Ryan Kreidler|2|0|0|0|0|1
686797|Brooks Lee|2|0|0|0|0|0
694230|Hendry Mendez|1|0|0|0|0|0
681546|James Outman|2|0|0|0|0|0
702176|Alan Roden|2|0|0|0|0|0
676572|Eric Wagaman|2|0|0|0|0|1
`,
  TB: `
699126|Gregory Barrios|2|1|0|0|0|1
650490|Yandy Díaz|3|1|0|0|1|1
700246|Carson Williams|2|1|1|0|0|0
663743|Nick Fortes|3|1|0|0|1|0
669234|Justyn-Henry Malloy|3|1|0|0|0|0
689200|Jacob Melton|3|1|0|0|1|0
669384|Raynel Delgado|2|0|0|0|0|0
815394|Theo Gillen|1|0|0|0|0|1
824615|Connor Hujsak|1|0|0|0|0|0
800060|Xavier Isaac|2|0|0|0|0|0
681371|Dom Keegan|1|0|0|0|0|0
695692|Cooper Kinney|2|0|0|0|0|0
658668|Edward Olivares|2|0|0|0|0|0
702556|Austin Overn|2|0|0|0|0|1
700652|Kenny Piper|1|0|0|0|0|0
666165|Blake Sabol|2|0|0|0|0|1
694966|Brayden Taylor|2|0|0|0|0|0
810938|Ben Williamson|2|0|0|0|0|0
`,
  TOR: `
682729|Jonatan Clase|3|3|1|0|0|0
669219|Je'Von Ward|1|1|1|0|0|0
685332|Carlos Mendoza|2|1|1|0|0|0
815873|Sean Keys|3|1|1|0|0|0
678218|Brandon Valenzuela|3|1|0|0|0|0
662139|Daulton Varsho|3|1|1|0|0|0
660821|Jesús Sánchez|4|1|0|0|0|0
806394|Robert Brooks|1|0|0|0|0|0
702690|Cutter Coffey|1|0|0|0|0|0
701540|J.R. Freethy|1|0|0|0|0|0
803385|Jay Harry|1|0|0|0|0|0
672463|Rafael Lantigua|2|0|0|0|0|1
807727|Charles McAdoo|3|0|0|0|0|0
805796|Arjun Nimmala|3|0|0|0|0|0
682818|Yohendrick Piñango|3|0|0|0|0|0
687069|Josh Rivera|1|0|0|0|0|0
694661|Riley Tirotta|0|0|0|0|0|0
`,
  DET: `
807726|John Peck|1|1|0|0|0|0
680664|Eduardo Valencia|2|1|0|0|0|0
669360|Trei Cruz|2|1|0|0|0|0
682985|Riley Greene|2|1|1|0|0|0
668670|Jake Rogers|2|1|0|0|0|0
596103|Austin Slater|2|1|0|0|0|0
679529|Spencer Torkelson|2|1|0|0|0|0
681481|Kerry Carpenter|3|1|0|0|0|0
650402|Gleyber Torres|3|1|0|0|0|0
801194|Max Anderson|2|0|0|0|0|0
595879|Javier Báez|2|0|0|0|0|0
703601|Max Clark|2|0|0|0|0|0
693307|Dillon Dingler|2|0|0|0|0|0
667452|Corey Julks|1|0|0|0|0|1
690993|Colt Keith|2|0|0|0|0|0
699073|Thayron Liranzo|2|0|0|0|0|0
805808|Kevin McGonigle|2|0|0|0|0|0
672761|Wenceel Pérez|2|0|0|0|0|0
`,
};
// Atlanta's roster list for Mar 1, 2026 (rosterType=gameday): id|name|position type
const ATL_ROSTER = `
660670|Ronald Acuña Jr.|Outfielder
645277|Ozzie Albies|Infielder
686948|Drake Baldwin|Catcher
607481|Aaron Bummer|Pitcher
689266|Dylan Dodd|Pitcher
643289|Mauricio Dubón|Infielder
693821|Bryce Elder|Pitcher
800311|Didier Fuentes|Pitcher
641656|Ian Hamilton|Pitcher
671739|Michael Harris II|Outfielder
802686|Hayden Harris|Pitcher
641680|Jonah Heim|Catcher
678226|Daysbel Hernández|Pitcher
656550|Grant Holmes|Pitcher
628452|Raisel Iglesias|Pitcher
641729|Joe Jiménez|Pitcher
673490|Ha-Seong Kim|Infielder
641755|Tyler Kinley|Pitcher
702910|Jhancarlos Lara|Pitcher
669276|Dylan Lee|Pitcher
625643|Reynaldo López|Pitcher
622761|Jorge Mateo|Infielder
691548|Rolddy Muñoz|Pitcher
669221|Sean Murphy|Catcher
621566|Matt Olson|Infielder
606303|Joel Payamps|Pitcher
595777|Jurickson Profar|Outfielder
663586|Austin Riley|Infielder
519242|Chris Sale|Pitcher
680885|Spencer Schwellenbach|Pitcher
700363|AJ Smith-Shawver|Pitcher
675911|Spencer Strider|Pitcher
660761|José Suarez|Pitcher
663158|Robert Suarez|Pitcher
694462|Hurston Waldrep|Pitcher
666214|Joey Wentz|Pitcher
642201|Eli White|Outfielder
689172|Brett Wisely|Infielder
573262|Mike Yastrzemski|Outfielder
664849|Danny Young|Pitcher
`;

const parse = (txt) => txt.trim().split("\n").map((l) => {
  const [id, name, pa, h, d, t, hr, bb] = l.split("|");
  return { id: +id, name, pa: +pa, h: +h, d: +d, t: +t, hr: +hr, bb: +bb };
});
const ABBR = { Outfielder: "OF", Infielder: "IF", Catcher: "C", Pitcher: "P" };
const atlRoster = ATL_ROSTER.trim().split("\n").map((l) => { const [id, name, type] = l.split("|"); return { id: +id, name, type }; });
const posOf = new Map(atlRoster.map((r) => [r.id, { abbreviation: ABBR[r.type] ?? "", type: r.type }]));
const batting = (p) => ({ hits: p.h, doubles: p.d, triples: p.t, homeRuns: p.hr, baseOnBalls: p.bb, plateAppearances: p.pa });
const entry = (p, teamId, played) => ({
  person: { id: p.id, fullName: p.name },
  position: posOf.get(p.id) ?? { abbreviation: "", type: "" }, // camp players' positions weren't saved
  parentTeamId: teamId,
  stats: { batting: played ? batting(p) : {} },
});

// Atlanta's whole camp: everyone who batted for either squad plus its roster list.
const atl1 = parse(LINES["ATL-831531"]), atl2 = parse(LINES["ATL-831585"]);
const atlCamp = new Map();
for (const p of [...atl1, ...atl2]) atlCamp.set(p.id, p);
for (const r of atlRoster) if (!atlCamp.has(r.id)) atlCamp.set(r.id, { id: r.id, name: r.name, pa: 0, h: 0, d: 0, t: 0, hr: 0, bb: 0 });
const atlSide = (played) => {
  const ids = new Set(played.map((p) => p.id));
  const players = {};
  for (const p of atlCamp.values()) players["ID" + p.id] = entry(p, 144, ids.has(p.id));
  return { team: { id: 144, abbreviation: "ATL" }, players };
};
const plainSide = (id, abbreviation, lines) => {
  const players = {};
  for (const p of lines) players["ID" + p.id] = entry(p, id, true);
  return { team: { id, abbreviation }, players };
};
write(D1, "boxscore-831531.json", { teams: { away: atlSide(atl1), home: plainSide(142, "MIN", parse(LINES.MIN)) } });
write(D1, "boxscore-831585.json", { teams: { away: plainSide(139, "TB", parse(LINES.TB)), home: atlSide(atl2) } });
write(D1, "boxscore-831639.json", { teams: { away: plainSide(141, "TOR", parse(LINES.TOR)), home: plainSide(116, "DET", parse(LINES.DET)) } });

const rosterFile = (people) => ({ roster: people.map((p) => ({ person: { id: p.id, fullName: p.name }, position: p.position })) });
write(D1, "roster-144.json", rosterFile(atlRoster.map((r) => ({ ...r, position: posOf.get(r.id) }))));
for (const [id, key] of [[142, "MIN"], [139, "TB"], [141, "TOR"], [116, "DET"]]) {
  write(D1, `roster-${id}.json`, rosterFile(parse(LINES[key]).map((p) => ({ ...p, position: { abbreviation: "", type: "" } }))));
}

/* ---------- Wed Mar 4, 2026 ---------- */
const D4 = "2026-03-04";
const N = { CAN: team(784, "CAN", 51), COLO: team(792, "COL", 51), NED: team(878, "NED", 51), NCA: team(881, "NCA", 51),
  PAN: team(890, "PAN", 51), PUR: team(897, "PUR", 51), ISR: team(840, "ISR", 51), DOM: team(805, "DOM", 51),
  BRA: team(776, "BRA", 51), CUB: team(798, "CUB", 51), MEX: team(867, "MEX", 51), GBR: team(821, "GBR", 51),
  ITA: team(841, "ITA", 51), USA: team(940, "USA", 51), VEN: team(944, "VEN", 51) };
const A = { ...T, ...N };
const g4 = (pk, type, at, a, h, tie) => game(pk, type, at, D4, A[a], A[h], tie);
write(D4, "schedule.json", { dates: [{ date: D4, games: [
  g4(831642, "S", "2026-03-04T18:05:00Z", "HOU", "BAL"), g4(831634, "S", "2026-03-04T18:05:00Z", "NYY", "BOS"),
  g4(831427, "E", "2026-03-04T18:05:00Z", "CAN", "PHI"), g4(831438, "E", "2026-03-04T18:05:00Z", "COLO", "ATL"),
  g4(831432, "E", "2026-03-04T18:05:00Z", "NED", "TB"), g4(831429, "E", "2026-03-04T18:05:00Z", "NCA", "STL"),
  g4(831433, "E", "2026-03-04T18:05:00Z", "PAN", "DET"), g4(831435, "E", "2026-03-04T18:05:00Z", "PUR", "MIN"),
  g4(831431, "E", "2026-03-04T18:10:00Z", "ISR", "NYM"), g4(836150, "E", "2026-03-04T19:05:00Z", "DET", "DOM", true),
  g4(831963, "S", "2026-03-04T20:05:00Z", "AZ", "ATH"), g4(831938, "E", "2026-03-04T20:05:00Z", "BRA", "TEX"),
  g4(831852, "E", "2026-03-04T20:05:00Z", "CIN", "CUB"), g4(831799, "E", "2026-03-04T20:05:00Z", "MEX", "LAD"),
  g4(831929, "S", "2026-03-04T20:10:00Z", "CHC", "MIL"), g4(831854, "E", "2026-03-04T20:10:00Z", "GBR", "SD", true),
  g4(831844, "E", "2026-03-04T20:10:00Z", "ITA", "LAA"), g4(831723, "E", "2026-03-04T20:10:00Z", "USA", "COL"),
  g4(831428, "E", "2026-03-04T23:05:00Z", "VEN", "WSH"), g4(831739, "S", "2026-03-05T02:05:00Z", "SEA", "SF"),
] }] });
write(D4, "roster-116.json", rosterFile(parse(LINES.DET).map((p) => ({ ...p, position: { abbreviation: "", type: "" } }))));
console.log("wrote", path.join(out, D1), "and", path.join(out, D4));
