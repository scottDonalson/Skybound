/**
 * The handbook: a small website about the game, written from the game's own
 * data. Nothing in it is typed by hand, so it cannot go out of date: run it
 * again after any change to the rules and it is right again.
 *
 *     npm run handbook        writes dist/handbook/index.html and the rest
 *
 * It is only files, so it can be opened from disk, served by any web server,
 * or published as it is.
 */

import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { starts, world } from '@skybound/content';
import { sizeOf, type BuildingDef, type Goods, type IslandDef } from '@skybound/sim';
import { BROKEN, FINDS, GOOD_ICON, JOBS, NODE_NAME, SEASON_LOOK } from '../../../apps/mobile/src/game/look';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = join(ROOT, 'dist', 'handbook');
// The pictures as packed for a phone (tools/art/art.py): small enough for a web page too.
const ART = join(ROOT, 'apps', 'mobile', 'assets', 'packed');
/** The picture of a building from its front corner, as a web address from the top of the site, or null. */
const portrait = (id: string) => (existsSync(join(ART, `${id}.webp`)) ? `art/${id}.webp` : null);

const { defs } = world;
const { rules } = defs;
const NAME = 'Ventorum';
const TITLE = `${NAME}: The Unfinished World`;

// --- small helpers ---------------------------------------------------------

const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const goodName = (id: string) => defs.goods.find(g => g.id === id)?.name ?? id;
const icon = (id: string) => GOOD_ICON[id] ?? '';
const good = (id: string) => `${icon(id)} ${esc(goodName(id))}`;
const num = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en-US') : (Math.round(n * 100) / 100).toLocaleString('en-US'));
const pct = (fraction: number) => `${Math.round(fraction * 100)}%`;
const cost = (bag: Goods | undefined) => {
  const parts = Object.entries(bag ?? {}).filter(([, n]) => n > 0);
  return parts.length === 0 ? 'Free' : parts.map(([id, n]) => `<span class="cost">${icon(id)} ${num(n)}</span>`).join(' ');
};
const scale = (bag: Goods, by: number): Goods => Object.fromEntries(Object.entries(bag).map(([id, n]) => [id, Math.ceil(n * by)]));
const duration = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : seconds >= 60 ? `${m}m` : `${Math.round(seconds)}s`;
};
const table = (head: string[], rows: string[][]) =>
  `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;

const KIND: Record<string, string> = {
  extractor: 'Gathers a raw good',
  processor: 'Makes one good from another',
  dwelling: 'Houses people',
  warehouse: 'Adds storage',
  service: 'Helps the houses around it',
  dock: 'Where ships are built',
  shipyard: 'Makes ships better',
  tradingPost: 'Buys and sells',
  observatory: 'Sees what blockers hide',
};

const buildings = Object.values(defs.buildings);
const levels = Array.from({ length: rules.maxLevel }, (_, i) => i + 1);
const coin = rules.coin;
const money = defs.goods.find(g => g.money)?.id;
const upkeep = (def: BuildingDef, level: number) => {
  if (!coin || def.kind === 'dwelling') return 0;
  const { w, h } = sizeOf(defs, def.id);
  return coin.upkeepPerTile * w * h * Math.pow(level, coin.upkeepPower ?? 2);
};

let stamp = '';
try {
  stamp = execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim();
} catch {
  stamp = 'unknown';
}
const made = new Date().toISOString().slice(0, 10);

// --- the page frame --------------------------------------------------------

const NAV: [string, string][] = [
  ['welcome.html', 'Start here'],
  ['world.html', 'The world'],
  ['index.html', 'Start'],
  ['buildings.html', 'Buildings'],
  ['people.html', 'People'],
  ['coin.html', 'Coin'],
  ['seasons.html', 'Seasons'],
  ['islands.html', 'Islands'],
  ['challenges.html', 'Challenges'],
  ['rules.html', 'Rules'],
];

function page(file: string, title: string, body: string, foot?: string): void {
  const depth = file.split('/').length - 1;
  const up = '../'.repeat(depth);
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${NAME} handbook</title>
<link rel="stylesheet" href="${up}style.css">
</head>
<body>
<header>
  <a class="brand" href="${up}index.html">${NAME} <span>handbook</span></a>
  <nav>${NAV.map(([href, label]) => `<a href="${up}${href}"${href === file ? ' class="here"' : ''}>${label}</a>`).join('')}</nav>
</header>
<main>
<h1>${esc(title)}</h1>
${body}
</main>
<footer>${foot ?? `Written from the game's own data on ${made}, at version <code>${stamp}</code>. Nothing here is typed by hand. The game is unfinished and every number is a starting value.`}</footer>
</body>
</html>
`;
  const path = join(OUT, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, html, 'utf8');
}

const CSS = `
:root { --bg:#f6f3ec; --ink:#1f2430; --soft:#5c6675; --line:#d9d2c3; --card:#fffdf8; --accent:#2f6f8f; --warm:#b5651d; }
@media (prefers-color-scheme: dark) { :root { --bg:#17202c; --ink:#e6eef5; --soft:#9fb2c6; --line:#2c3a4b; --card:#1d2a39; --accent:#7cc4e4; --warm:#ffd166; } }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--ink); font:16px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; }
header { display:flex; flex-wrap:wrap; gap:8px 20px; align-items:baseline; padding:14px 16px; border-bottom:1px solid var(--line); background:var(--card); }
.brand { font-weight:800; font-size:20px; color:var(--ink); text-decoration:none; }
.brand span { font-weight:400; color:var(--soft); }
nav { display:flex; flex-wrap:wrap; gap:4px 14px; }
nav a { color:var(--accent); text-decoration:none; }
nav a.here { color:var(--ink); font-weight:700; }
main { max-width:920px; margin:0 auto; padding:8px 16px 40px; }
h1 { font-size:30px; margin:22px 0 6px; }
.portrait { float:right; width:190px; max-width:42%; margin:-34px 0 6px 14px; }
.thumb { width:44px; height:44px; object-fit:cover; object-position:50% 62%; vertical-align:middle; margin-right:8px; }
.named { display:inline-flex; align-items:center; text-decoration:none; white-space:nowrap; }
h2 { font-size:21px; margin:30px 0 8px; padding-top:6px; border-top:1px solid var(--line); }
h3 { font-size:17px; margin:20px 0 6px; }
p { margin:8px 0; }
a { color:var(--accent); }
.lede { color:var(--soft); font-size:18px; margin-bottom:14px; }
.note { color:var(--soft); font-size:14px; }
.scroll { overflow-x:auto; }
table { border-collapse:collapse; width:100%; margin:8px 0 14px; font-size:15px; }
th, td { text-align:left; padding:6px 10px; border-bottom:1px solid var(--line); vertical-align:top; }
th { color:var(--soft); font-weight:600; font-size:13px; text-transform:uppercase; letter-spacing:.04em; }
.cost { white-space:nowrap; margin-right:8px; }
.cards { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:10px; margin:10px 0; }
.card { display:block; background:var(--card); border:1px solid var(--line); border-radius:10px; padding:10px 12px; color:var(--ink); text-decoration:none; }
.card b { display:block; font-size:17px; }
.card span { color:var(--soft); font-size:14px; }
.facts { display:grid; grid-template-columns:repeat(auto-fill, minmax(190px, 1fr)); gap:8px; margin:10px 0; }
.fact { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:8px 12px; }
.fact small { display:block; color:var(--soft); font-size:12px; text-transform:uppercase; letter-spacing:.04em; }
.room { width:100%; max-width:600px; border-radius:12px; border:3px solid var(--line); display:block; margin:8px 0; }
.jobs { display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; }
.job { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:10px 12px; }
.job b { color:var(--warm); }
.map { border-collapse:separate; border-spacing:2px; width:auto; margin:8px 0; }
.map td { width:22px; height:22px; padding:0; border:0; border-radius:3px; text-align:center; font-size:12px; line-height:22px; }
.t-sky { background:transparent; }
.t-open { background:#8fd694; }
.t-cloudbank { background:#e8eef2; }
.t-thickCloudbank { background:#b9c4cc; }
.t-overgrowth { background:#5e8f4f; }
.t-rockfall { background:#8a7b6c; }
.t-stormwall { background:#4a4f66; }
.t-keel { background:#ffd166; }
.key span { display:inline-block; width:14px; height:14px; border-radius:3px; vertical-align:-2px; margin:0 4px 0 12px; border:1px solid var(--line); }
footer { max-width:920px; margin:0 auto; padding:16px; color:var(--soft); font-size:13px; border-top:1px solid var(--line); }
code { background:var(--card); border:1px solid var(--line); border-radius:4px; padding:0 4px; }
`;

// --- pieces ----------------------------------------------------------------

function where(def: BuildingDef): string {
  const parts: string[] = [];
  if (def.requiresNode) parts.push(`Only on ${NODE_NAME[def.requiresNode]}`);
  if (def.edge) parts.push('Only at the edge of the island');
  return parts.join('. ') || 'Anywhere open';
}

function size(def: BuildingDef): string {
  const { w, h } = sizeOf(defs, def.id);
  return `${w}×${h}`;
}

function makes(def: BuildingDef): string {
  return def.produces ? `${good(def.produces.good)} ${num(def.produces.perMinute)}/min` : '';
}

function uses(def: BuildingDef): string {
  return (def.consumes ?? []).map(c => `${good(c.good)} ${num(c.perMinute)}/min`).join('<br>');
}

function map(island: IslandDef): string {
  const n = island.gridSize;
  const rows: string[] = [];
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) {
      const t = island.tiles[y * n + x]!;
      const keel = x === island.keel.x && y === island.keel.y;
      const start = island.start.buildings.find(b => b.x === x && b.y === y);
      const kind = t.gap ? 'sky' : keel ? 'keel' : (t.blocker ?? 'open');
      const mark = keel ? '◆' : t.node ? NODE_NAME[t.node]!.charAt(0) : start ? '▲' : '';
      const title = t.gap
        ? 'Open sky'
        : keel
          ? 'The Keelstone'
          : [t.blocker ? (defs.blockers[t.blocker]?.name ?? t.blocker) : 'Open ground', t.node ? NODE_NAME[t.node] : '', start ? `Starts with a ${defs.buildings[start.type]?.name}` : '']
              .filter(Boolean)
              .join(', ');
      row += `<td class="t-${kind}" title="${esc(title)}">${mark}</td>`;
    }
    rows.push(`<tr>${row}</tr>`);
  }
  return `<table class="map">${rows.join('')}</table>`;
}

const MAP_KEY = `<p class="note key">Key:<span class="t-open"></span>open ground<span class="t-cloudbank"></span>cloud<span class="t-thickCloudbank"></span>thick cloud<span class="t-overgrowth"></span>overgrowth<span class="t-rockfall"></span>rockfall<span class="t-stormwall"></span>stormwall<span class="t-keel"></span>the Keelstone. A letter marks what is in the ground (${Object.values(NODE_NAME)
  .map(n => `${n.charAt(0)} ${n}`)
  .join(', ')}); ▲ is a building you start with. The top of each map is the far side of the island.</p>`;

function islandFacts(island: IslandDef): string {
  const land = island.tiles.filter(t => !t.gap).length;
  const open = island.tiles.filter((t, i) => !t.gap && !t.blocker && i !== island.keel.y * island.gridSize + island.keel.x).length;
  const nodes: Record<string, number> = {};
  for (const t of island.tiles) if (t.node) nodes[t.node] = (nodes[t.node] ?? 0) + 1;
  const ground = Object.entries(nodes)
    .map(([kind, n]) => `${n} ${NODE_NAME[kind as keyof typeof NODE_NAME]}`)
    .join(', ');
  return `<div class="facts">
<div class="fact"><small>Land</small>${land} tiles, ${open} open at the start</div>
<div class="fact"><small>In the ground</small>${ground || 'Nothing special'}</div>
<div class="fact"><small>Keelstone asks for</small>${island.keel.stages.map((s, i) => `${i + 1}: ${cost(s)}`).join('<br>')}</div>
<div class="fact"><small>Highest rank of people</small>${esc(rules.tiers[island.maxTier]?.name ?? '')}</div>
</div>`;
}

// --- pages -----------------------------------------------------------------

function buildIndex(): void {
  const rooms = buildings.filter(b => JOBS[b.id] && existsSync(join(ART, `room-${b.id}.jpg`))).length;
  page(
    'index.html',
    TITLE,
    `<p class="lede">A handbook for the game, written by the game. It lists what there is to build, who lives on your islands, what things cost and how the rules work, exactly as they are in the version below.</p>
<div class="cards">
<a class="card" href="welcome.html"><b>Start here</b><span>For testers: installing, what to try, and how to tell us what you think</span></a>
<a class="card" href="world.html"><b>The world</b><span>The Heart, the Girdle and the clans: why there are islands and no ground</span></a>
<a class="card" href="buildings.html"><b>Buildings</b><span>${buildings.length} of them: what each costs, makes and needs</span></a>
<a class="card" href="people.html"><b>People</b><span>${rules.tiers.map(t => t.name).join(', ')}</span></a>
<a class="card" href="coin.html"><b>Coin</b><span>Tax, upkeep, the purse and every price</span></a>
<a class="card" href="seasons.html"><b>Seasons</b><span>${world.rules.seasons?.list.length ?? 0} seasons across ${world.sectors.length} parts of the sky</span></a>
<a class="card" href="islands.html"><b>Islands</b><span>${starts.length} places to begin and ${world.sky.length} islands to find</span></a>
<a class="card" href="challenges.html"><b>Challenges</b><span>${world.challenges?.length ?? 0} goals to start you off</span></a>
<a class="card" href="rules.html"><b>Rules</b><span>Sizes, hauling, the edge, workplaces and upgrades</span></a>
</div>
<h2>The goods</h2>
<div class="scroll">${table(
      ['Good', 'Made by', 'Used by', 'Worth'],
      defs.goods
        .filter(g => !g.money)
        .map(g => [
          good(g.id),
          buildings
            .filter(b => b.produces?.good === g.id)
            .map(b => `<a href="buildings/${b.id}.html">${esc(b.name)}</a>`)
            .join(', ') || '—',
          [
            ...buildings.filter(b => b.consumes?.some(c => c.good === g.id)).map(b => `<a href="buildings/${b.id}.html">${esc(b.name)}</a>`),
            ...rules.tiers.filter(t => t.needs.some(n => n.good === g.id)).map(t => `<a href="people.html">${esc(t.name)}</a>`),
          ].join(', ') || '—',
          g.value ? String(g.value) : '—',
        ])
    )}</div>
<p class="note">"Worth" is what a good counts for when it is traded at a Mooring. ${rooms} of the ${buildings.filter(b => JOBS[b.id]).length} workplaces have a picture of their room so far.</p>`
  );
}

/**
 * The one page written by hand: for someone handed an early build. What only the owner knows (where
 * feedback goes) is in tools/handbook/testers.json. The link to install is never put here: anyone
 * who has it can install the build, and this page is public.
 */
function buildWelcome(): void {
  let feedback = '';
  try {
    feedback = String(JSON.parse(readFileSync(join(ROOT, 'tools', 'handbook', 'testers.json'), 'utf8')).feedback ?? '').trim();
  } catch {
    feedback = '';
  }
  const free = rules.haul?.freeTiles ?? 0;
  const first = rules.tiers[0]?.name ?? 'settlers';
  const mail = feedback
    ? `<a href="mailto:${esc(feedback)}?subject=${encodeURIComponent(NAME + ' feedback')}">${esc(feedback)}</a>`
    : 'the person who invited you (reply to their message)';
  page(
    'welcome.html',
    'Start here',
    `<p class="lede">Thank you for trying ${NAME} early. It is an unfinished game about settling the pieces of <a href="world.html">a world that never came together</a>: you clear the cloud, build, and keep your people supplied. This page is all you need to begin.</p>

<h2>Installing it</h2>
<p>For now the game runs on <b>Android phones</b> only, and it is not in the Play Store yet.</p>
<ol>
<li>Open the link you were sent, on your phone, and tap <b>Install</b>.</li>
<li>Open the file it downloads. Android will warn that the app did not come from the Play Store and ask you to allow your browser to install apps. That warning is expected for any app outside a store; allow it.</li>
<li>Open ${NAME} from your apps.</li>
</ol>
<p class="note">A newer build installs over the old one and keeps your game. Please do not pass the link on: it is for testers.</p>

<h2>Your first quarter of an hour</h2>
<p>A guide at the bottom of the screen suggests one next step at a time. You can ignore it or switch it off in Settings. If you would rather find your own way, these are the things to know:</p>
<ul>
<li><b>Tap a cloud at the edge of your land</b> to send a crew to clear it. Cleared land is land you can build on.</li>
<li><b>Build</b> from the menu, then drag a building to move it. Two of the same building at the same level, dropped one on the other, <b>merge</b> into one of the next level.</li>
<li><b>Tap a workplace and look inside.</b> Every one has three jobs in a row, and the slowest sets how much it makes.</li>
<li><b>Keep things close.</b> A workplace within ${free} tiles of what feeds it loses nothing; further off, hauling costs it output. Carts on the lanes show what is going where.</li>
<li><b>Mind the wind.</b> White arrows show which way it blows on each island. Some buildings only help what is downwind of them.</li>
<li><b>Turn the island</b> with the two arrow buttons to see behind things, and pinch to zoom.</li>
<li><b>Your ${esc(first)} need things</b>, and more as they rise in rank. <a href="people.html">People</a> lists what.</li>
</ul>
<p>Everything else is in this handbook, written from the game's own numbers: <a href="buildings.html">buildings</a>, <a href="coin.html">coin</a>, <a href="seasons.html">seasons</a>, <a href="islands.html">islands</a> and the <a href="rules.html">rules</a>.</p>

<h2>What we would most like to hear</h2>
<ul>
<li>Where you got stuck, or did not know what to do next.</li>
<li>Anything that looked broken, wrong or out of place, however small.</li>
<li>When you stopped playing, and why.</li>
<li>What you enjoyed, so it is not lost by accident.</li>
</ul>

<h2>Telling us</h2>
<p>Email ${mail}. A sentence is plenty, and a screenshot is worth a paragraph.</p>
<p>If something goes wrong in the game itself, open <b>Settings</b> and tap <b>Share a problem report</b>. It makes a short note of what happened, with the game's version and your phone's, that you can send the same way. It holds nothing personal.</p>

<h2>What to expect</h2>
<ul>
<li>It is early. Things will change between builds, and now and then a new build may have to start your game again.</li>
<li>There is no music yet, and only a few sounds.</li>
<li>Later islands and the late game have had the least testing. If the numbers stop making sense, that is worth telling us.</li>
</ul>`,
    `The one page of this handbook written by hand, for testers. Last built ${made}, for version <code>${stamp}</code>.`
  );
}

/**
 * The setting, told for a player. Written by hand from docs/01-game-design.md, section 12, which is
 * where it is decided: change it there first. What the late game holds (what the Heart is) is left
 * out on purpose.
 */
function buildWorld(): void {
  const tiers = rules.tiers.map(t => t.name);
  page(
    'world.html',
    'The Unfinished World',
    `<p class="lede">There is no planet. There never was one.</p>

<h2>The Heart</h2>
<p>At the middle of everything is the <b>Heart</b>: something small, dark and immensely heavy. Around it, where a world should have formed, the land never came together. It circles the Heart in thousands of pieces, from pebbles to islands a day's walk across.</p>
<p>It never will come together. This close to the Heart, its pull tears apart anything that tries to grow large. The world is not broken. It is unfinished.</p>

<h2>The Girdle</h2>
<p>The pieces share one thing: the <b>Girdle</b>, a great ring of air that the Heart holds along the same path. It is thickest in the middle, where the islands are, and thins to nothing above and below. Cloud, rain and storm all happen inside it. Everything alive lives inside it.</p>
<p>Down is toward the Heart, and storms come up from below. Look low in the sky from your first island and you can see it.</p>

<h2>The Skyward Clans</h2>
<p>The clans do not think of their islands as floating. To them the islands are simply the world, and the idea of ground that goes on in every direction is a children's story.</p>
<p>Three kinds of people make a sky town. <b>${esc(tiers[0] ?? '')}</b> cling on wherever there is land to stand on. <b>${esc(tiers[1] ?? '')}</b> make the rope and sail a town runs on. <b>${esc(tiers[2] ?? '')}</b> build the ships and fly them. <a href="people.html">What each of them needs</a> is the reason anything is made at all.</p>

<h2>Why the game is as it is</h2>
<p>None of this is decoration. It is the reason for rules you will meet.</p>
<div class="scroll">${table(
      ['In the game', 'In the world'],
      [
        ['Islands are separate and small', 'They are pieces of a world that could not form'],
        ['Cloud, overgrowth, rock and storm cover land you have not cleared', 'The weather and debris of the Girdle, settled on land nobody has claimed'],
        ['Driftwood is the first thing you gather, with nets', 'The air between islands is full of what should have been land: timber and wreckage, there for the catching'],
        ['Every island has a <b>Keelstone</b> to dig out and rig', 'The heavy heart of an island. Rigged, it holds the island steady and lets it be steered. Unrigged, the island wanders, and every trip to it takes twice as long'],
        ['Islands have to be scouted for', 'Each is on its own path round the Heart, so what is near you has to be found, and changes'],
        ['Ships carry goods between your islands', 'No island has everything, and nothing stays where it was'],
        ['An island can be brought home and joined to yours', 'With its Keelstone rigged and sails raised, a piece of the world can be sailed to another and made fast'],
        ['Each island has its own wind', 'The Girdle is always moving, and every island sits in it differently'],
      ]
    )}</div>

<h2>How people here talk</h2>
<ul>
<li>Nobody says "floating islands" or "the surface". There is no surface.</li>
<li>Distance is measured in time: an island is "four days out and closing".</li>
<li>The world is beautiful, and nobody in it thinks of it as broken.</li>
</ul>

<p class="note">The idea rests on something real. A body that circles close to something very dense cannot hold itself together or join with its neighbours, which is why Saturn has rings where a moon might have been. A ring of air held along an orbit is real too, though the real ones are thin. The game takes its liberties from there: the Girdle is far thicker than nature would allow, and an island has ordinary ground underfoot. It aims to feel reasoned, not to pass review.</p>`,
    `Written by hand, from the game's design. Last built ${made}, for version <code>${stamp}</code>.`
  );
}

function buildBuildings(): void {
  page(
    'buildings.html',
    'Buildings',
    `<p class="lede">Everything that can be built. Tap a name for its own page.</p>
<div class="scroll">${table(
      ['Building', 'What it does', 'Size', 'Where', 'First one costs', 'Makes', 'Uses'],
      buildings.map(b => [`<a class="named" href="buildings/${b.id}.html">${portrait(b.id) ? `<img class="thumb" src="${portrait(b.id)}" alt="">` : ''}<b>${esc(b.name)}</b></a>`, KIND[b.kind] ?? b.kind, size(b), where(b), cost(b.baseCost), makes(b) || '—', uses(b) || '—'])
    )}</div>
<p class="note">Each further one of the same building on an island costs ${pct(rules.priceGrowth - 1)} more than the last.</p>`
  );

  for (const b of buildings) {
    const jobs = JOBS[b.id];
    const broken = BROKEN[b.id];
    const hasRoom = existsSync(join(ART, `room-${b.id}.jpg`));
    const who = rules.tiers[b.workforceTier ?? 0]?.name ?? 'workers';
    const working = b.kind === 'extractor' || b.kind === 'processor';
    let body = `${portrait(b.id) ? `<img class="portrait" src="../${portrait(b.id)}" alt="The ${esc(b.name)} as it stands on an island.">` : ''}<p class="lede">${KIND[b.kind] ?? b.kind}.</p>
<div class="facts">
<div class="fact"><small>Size</small>${size(b)} tiles</div>
<div class="fact"><small>Where</small>${where(b)}</div>
<div class="fact"><small>First one costs</small>${cost(b.baseCost)}</div>
${b.produces ? `<div class="fact"><small>Makes</small>${makes(b)}</div>` : ''}
${b.consumes?.length ? `<div class="fact"><small>Uses</small>${uses(b)}</div>` : ''}
${b.kind !== 'dwelling' ? `<div class="fact"><small>Worked by</small>${esc(who)}</div>` : ''}
${b.serves ? `<div class="fact"><small>Helps</small>Roosts downwind of it, up to ${b.serves.reach} tiles, house ${pct(b.serves.housing)} more</div>` : ''}
</div>`;

    const head = ['Level', b.kind === 'dwelling' ? 'Houses' : 'Workers needed'];
    if (b.produces) head.push('Makes a minute');
    if (coin && b.kind !== 'dwelling') head.push('Upkeep a minute');
    head.push('To reach this level');
    body += `<h2>By level</h2><p>Two of the same building at the same level merge into one of the next.</p><div class="scroll">${table(
      head,
      levels.map(level => {
        const row = [String(level), b.kind === 'dwelling' ? num(rules.dwellingCapacityByLevel[level - 1] ?? 0) : num(rules.workforceByLevel[level - 1] ?? 0)];
        if (b.produces) {
          const advanced = level >= rules.advancedLevel ? (b.advanced?.outputFactor ?? 1) : 1;
          row.push(`${icon(b.produces.good)} ${num(b.produces.perMinute * (rules.outputByLevel[level - 1] ?? 1) * advanced)}`);
        }
        if (coin && b.kind !== 'dwelling') row.push(`${money ? icon(money) : ''} ${num(upkeep(b, level))}`);
        const factor = rules.upgradeCostByLevel[level - 2];
        row.push(level === 1 ? 'Built at this level' : factor === undefined ? '—' : cost(sum(scale(b.baseCost, factor), rules.upgradeFittings[level - 2] ?? {})));
        return row;
      })
    )}</div>`;
    if (b.advanced) {
      body += `<p class="note">From level ${rules.advancedLevel} it works to a better recipe: ${
        b.advanced.inputFactor !== undefined ? `it uses ${pct(1 - b.advanced.inputFactor)} less` : `it makes ${pct((b.advanced.outputFactor ?? 1) - 1)} more`
      }.</p>`;
    }

    if (working && jobs) {
      body += `<h2>Inside</h2><p>Every workplace has three jobs in a row. The slowest sets how much it makes.</p>`;
      if (hasRoom) body += `<img class="room" src="../art/room-${b.id}.jpg" alt="The room inside the ${esc(b.name)}, seen from above: ${esc(jobs.join(', '))}.">`;
      else body += `<p class="note">There is no picture of this room yet.</p>`;
      body += `<div class="jobs">${jobs
        .map((job, i) => `<div class="job"><b>${i + 1}. ${esc(job)}</b>${broken?.[i] ? `<div class="note">What can break: ${esc(broken[i]!.charAt(0).toLowerCase() + broken[i]!.slice(1))}.</div>` : ''}</div>`)
        .join('')}</div>`;
      if (FINDS[b.id]) body += `<p class="note">Now and then: "${esc(FINDS[b.id]!)}".</p>`;
    }

    const feeds = buildings.filter(o => b.produces && o.consumes?.some(c => c.good === b.produces!.good));
    const fedBy = buildings.filter(o => o.produces && b.consumes?.some(c => c.good === o.produces!.good));
    if (feeds.length + fedBy.length > 0) {
      body += `<h2>In the chain</h2>`;
      if (fedBy.length > 0) body += `<p>Needs what these make: ${fedBy.map(o => `<a href="${o.id}.html">${esc(o.name)}</a>`).join(', ')}. Standing within ${rules.haul?.freeTiles ?? 0} tiles of one, or of a Hold or Skydock, costs it nothing.</p>`;
      if (feeds.length > 0) body += `<p>What it makes is used by: ${feeds.map(o => `<a href="${o.id}.html">${esc(o.name)}</a>`).join(', ')}.</p>`;
    }
    page(`buildings/${b.id}.html`, b.name, body);
  }
}

function sum(a: Goods, b: Goods): Goods {
  const out: Record<string, number> = { ...a };
  for (const id in b) out[id] = (out[id] ?? 0) + (b[id] ?? 0);
  return out;
}

function buildPeople(): void {
  const purse = coin?.purse;
  page(
    'people.html',
    'People',
    `<p class="lede">People come when there is a roof for them and what they need. Ranking them up is how an island grows: each rank works different buildings, pays more tax and lets the purse hold more.</p>
<div class="scroll">${table(
      ['Rank', 'Each needs a minute', 'Tax a minute', 'Lets the purse hold', 'Will only settle when', 'To promote a Roost'],
      rules.tiers.map((t, i) => [
        `<b>${esc(t.name)}</b>`,
        t.needs.map(n => `${good(n.good)} ${num(n.perMinute)}${n.from ? ` <span class="note">(once there are ${n.from})</span>` : ''}`).join('<br>'),
        t.tax ? `${money ? icon(money) : ''} ${num(t.tax)}` : '—',
        purse ? `${money ? icon(money) : ''} ${num(purse.perHead[i] ?? 0)} each` : '—',
        [t.minFound ? `${t.minFound} islands have been found, home included` : '', t.minLand ? `home has ${t.minLand} tiles of land` : ''].filter(Boolean).join('; ') || 'From the start',
        i === 0 ? 'The first rank' : cost(t.promotionCost),
      ])
    )}</div>
<p class="note">A Roost houses ${rules.dwellingCapacityByLevel.map(n => num(n)).join(', ')} people at levels 1 to ${rules.maxLevel}. People pay tax in full when they have everything they need, and less in proportion when they do not. The landing party works but pays nothing.</p>
<h2>Who works where</h2>
${rules.tiers
  .map((t, i) => {
    const list = buildings.filter(b => b.kind !== 'dwelling' && (b.workforceTier ?? 0) === i);
    return `<p><b>${esc(t.name)}:</b> ${list.map(b => `<a href="buildings/${b.id}.html">${esc(b.name)}</a>`).join(', ') || 'nothing yet'}.</p>`;
  })
  .join('')}`
  );
}

function buildCoin(): void {
  if (!coin) return;
  const purse = coin.purse;
  page(
    'coin.html',
    'Coin',
    `<p class="lede">Coin is what your people pay in tax. Almost everything costs some, and how much you can hold depends on who lives on your islands.</p>
<div class="facts">
<div class="fact"><small>Comes from</small>Tax: ${rules.tiers.map(t => `${esc(t.name)} ${num(t.tax ?? 0)}`).join(', ')} a minute each</div>
<div class="fact"><small>Upkeep</small>${num(coin.upkeepPerTile)} a minute for each tile a building stands on, times its level to the power ${coin.upkeepPower ?? 2}. Roosts cost nothing</div>
${purse ? `<div class="fact"><small>The purse holds</small>${num(purse.base)} for each island you hold, plus ${rules.tiers.map((t, i) => `${num(purse.perHead[i] ?? 0)} per ${esc(t.name.replace(/s$/, ''))}`).join(', ')} there is a roof for</div>` : ''}
<div class="fact"><small>Hurrying a crew</small>${num(coin.hurryPerSecond)} for each second left</div>
</div>
<p>Upkeep comes out of the tax before it is paid in. It can use all of it, but the purse never goes down for standing still or for being away. Tax and selling stop when the purse is full; a reward or a find can take it over.</p>
<h2>What things cost in coin</h2>
<div class="scroll">${table(
      ['', 'Coin', 'With'],
      [
        ...buildings
          .slice()
          .sort((a, b) => (a.baseCost[money ?? ''] ?? 0) - (b.baseCost[money ?? ''] ?? 0))
          .map(b => {
            const { [money ?? '']: c = 0, ...rest } = b.baseCost;
            return [`<a href="buildings/${b.id}.html">${esc(b.name)}</a>`, c > 0 ? num(c) : 'None', cost(rest)];
          }),
        ...rules.tiers.slice(1).map(t => {
          const { [money ?? '']: c = 0, ...rest } = t.promotionCost;
          return [`Promote a Roost to ${esc(t.name)}`, num(c), cost(rest)];
        }),
        (() => {
          const { [money ?? '']: c = 0, ...rest } = world.rules.shipCost;
          return ['A ship (the first)', num(c), cost(rest)];
        })(),
      ]
    )}</div>
<h2>Upkeep by level</h2>
<div class="scroll">${table(['A building on', ...levels.map(l => `Level ${l}`)], [1, 2, 4].map(tiles => [`${tiles} tile${tiles > 1 ? 's' : ''}`, ...levels.map(l => num(coin.upkeepPerTile * tiles * Math.pow(l, coin.upkeepPower ?? 2)))]))}</div>
<p class="note">A coin a minute, for each building. A town of upgraded buildings cannot be paid for by ${esc(rules.tiers[0]?.name ?? '')} alone.</p>`
  );
}

function buildSeasons(): void {
  const s = world.rules.seasons;
  if (!s) return;
  const effect = (output: Readonly<Record<string, number>>) =>
    Object.entries(output)
      .sort((a, b) => b[1] - a[1])
      .map(([id, f]) => `${good(id)} ${f >= 1 ? '+' : '−'}${pct(Math.abs(f - 1))}`)
      .join('<br>');
  page(
    'seasons.html',
    'Seasons',
    `<p class="lede">The sky has ${world.sectors.length} parts, each in a different season. Every ${duration(s.seconds)} they all move on by one. An island has the season of the part of the sky it is in.</p>
<div class="scroll">${table(
      ['Season', 'What it does to what is made'],
      s.list.map(season => [`${SEASON_LOOK[season.id]?.icon ?? ''} <b>${esc(season.name)}</b>`, effect(season.output)])
    )}</div>
<h2>Where each part of the sky begins</h2>
<div class="scroll">${table(
      ['Part of the sky', 'At the start of a game', 'Islands there'],
      world.sectors.map((sector, i) => [
        esc(sector.charAt(0).toUpperCase() + sector.slice(1)),
        `${SEASON_LOOK[s.list[i % s.list.length]!.id]?.icon ?? ''} ${esc(s.list[i % s.list.length]!.name)}`,
        world.sky
          .filter(k => k.sector === sector)
          .map(k => esc(k.island.name))
          .join(', ') || '—',
      ])
    )}</div>
<h2>Sailing home</h2>
<div class="facts">
<div class="fact"><small>To sail home to another part</small>${cost(s.voyageCost)}</div>
<div class="fact"><small>The voyage takes</small>${duration(s.voyageSeconds)} with plain sails</div>
</div>
<div class="scroll">${table(
      ['Better sails', 'Cost', 'The voyage then takes'],
      s.sails.map((sail, i) => [`Set ${i + 1}`, cost(sail.cost), duration(s.voyageSeconds * s.sails.slice(0, i + 1).reduce((f, x) => f * x.time, 1))])
    )}</div>
<p class="note">Until home arrives it keeps the season of where it was. Islands you have not joined to home stay where the sky put them.</p>`
  );
}

function buildIslands(): void {
  page(
    'islands.html',
    'Islands',
    `<p class="lede">Where a game can begin, and what is out there to find.</p>
${MAP_KEY}
<h2>Places to begin</h2>
${starts
  .map(
    start => `<h3>${esc(start.name)}</h3>
<p>${esc(start.blurb)}</p>
<p><b>Good:</b> ${esc(start.good)}<br><b>Hard:</b> ${esc(start.hard)}</p>
${islandFacts(start.world.home)}
<div class="scroll">${map(start.world.home)}</div>
<p class="note">Begins with ${cost(start.world.home.start.goods)}, a landing party of ${start.world.home.start.baseWorkforce}${start.world.startShips ? `, and ${start.world.startShips} ship` : ''}${
      start.world.startSector ? `, in the ${esc(start.world.startSector)}` : ''
    }.</p>`
  )
  .join('')}
<h2>Islands to find</h2>
${world.sky
  .slice()
  .sort((a, b) => a.distance - b.distance)
  .map(
    k => `<h3>${esc(k.island.name)}</h3>
<div class="facts">
<div class="fact"><small>Where</small>${esc(k.sector)}, ${k.distance} away</div>
<div class="fact"><small>To land on it</small>${cost(k.landingKit)}</div>
<div class="fact"><small>To bring it home</small>${cost(k.sailCost)}</div>
</div>
${islandFacts(k.island)}
<div class="scroll">${map(k.island)}</div>`
  )
  .join('')}
<p class="note">Past these, scouts at full reach keep finding new islands without end.</p>`
  );
}

function buildChallenges(): void {
  const list = world.challenges ?? [];
  const text = (goal: (typeof list)[number]['goal']): string => {
    switch (goal.kind) {
      case 'people':
        return `Have ${goal.count} ${rules.tiers[goal.tier]?.name ?? 'people'}`;
      case 'build':
        return goal.count === 1 ? `Build a ${defs.buildings[goal.building]?.name ?? goal.building}` : `Build ${goal.count} ${defs.buildings[goal.building]?.name ?? goal.building}s`;
      case 'level':
        return `Upgrade a building to level ${goal.level}`;
      case 'ships':
        return goal.count === 1 ? 'Build a ship' : `Own ${goal.count} ships`;
      case 'islands':
        return goal.count === 2 ? 'Land on a second island' : `Hold ${goal.count} islands`;
      case 'found':
        return `Find ${goal.count - 1} other islands`;
      case 'joined':
        return goal.count === 1 ? 'Bring an island home' : `Bring ${goal.count} islands home`;
      case 'keel':
        return "Rig home's Keelstone";
    }
  };
  page(
    'challenges.html',
    'Challenges',
    `<p class="lede">One goal at a time, in this order. Each pays when you claim it.</p>
<div class="scroll">${table(['', 'Goal', 'Pays'], list.map((c, i) => [String(i + 1), esc(text(c.goal)), cost(c.reward)]))}</div>
<h2>Milestones</h2>
<p>Reaching these numbers of people pays once each.</p>
<div class="scroll">${table(
      ['People', 'Pays'],
      (world.milestones ?? []).map(m => [`${m.count} ${esc(rules.tiers[m.tier]?.name ?? '')}`, m.reward?.goods ? cost(m.reward.goods) : m.reward?.crews ? `${m.reward.crews} more crew` : ''])
    )}</div>`
  );
}

function buildRules(): void {
  const st = rules.stations;
  page(
    'rules.html',
    'Rules',
    `<p class="lede">The rules that decide where things go and how well they work.</p>
<h2>Sizes and the edge</h2>
<p>Most buildings stand on one tile. Some are bigger: ${buildings
      .filter(b => size(b) !== '1×1')
      .map(b => `<a href="buildings/${b.id}.html">${esc(b.name)}</a> (${size(b)})`)
      .join(', ')}. A long building can be turned a quarter.</p>
<p>Some work over the side and can only stand at the edge of the island, where there is open sky beside them: ${buildings
      .filter(b => b.edge)
      .map(b => `<a href="buildings/${b.id}.html">${esc(b.name)}</a>`)
      .join(', ')}.</p>
<h2>Hauling</h2>
${
  rules.haul
    ? `<p>What a workplace uses is carried from the nearest building that makes it, or from a Hold or Skydock. Within ${rules.haul.freeTiles} tiles that costs nothing. Each tile further slows bringing in by ${pct(rules.haul.lossPerTile)}, down to ${pct(rules.haul.maxLoss)} at the worst.</p>`
    : ''
}
<p>A workplace beside one that makes what it uses gets ${pct(rules.adjacencyBonus)} more, up to ${pct(rules.adjacencyMax)}. A building at the top level gives the makers beside it ${pct(rules.auraBonus)} more.</p>
<h2>Inside a workplace</h2>
${
  st
    ? `<p>Every workplace has three jobs in a row: bringing in, working, sending out. Its crew is ${st.evenPoints * 3} parts, ${st.evenPoints} on each to begin with, and you can move them. The slowest job sets what the building makes.</p>
<div class="facts">
<div class="fact"><small>Stations are practised</small>After ${st.levelSeconds.map(duration).join(', ')} of work: ${pct(st.levelBonus)} more pace each time</div>
<div class="fact"><small>Things break</small>About every ${duration(st.wearSeconds)} of work with the game open. The station runs at ${pct(1 - st.wearLoss)} until it is mended, which takes ${duration(st.mendSeconds)} if left</div>
<div class="fact"><small>Finds</small>Every ${duration(st.findSeconds)} of work, worth ${num(st.findMinutes)} minutes of what the building makes</div>
</div>
<p class="note">Nothing breaks while you are away.</p>`
    : ''
}
<h2>Upgrading</h2>
<p>Two of the same building at the same level merge into one of the next, up to level ${rules.maxLevel}.</p>
<div class="scroll">${table(
      ['To level', 'Costs', 'Makes', 'Workers'],
      levels
        .slice(1)
        .map(l => [
          String(l),
          `${num(rules.upgradeCostByLevel[l - 2] ?? 0)}× the building's price${Object.keys(rules.upgradeFittings[l - 2] ?? {}).length > 0 ? `, plus ${cost(rules.upgradeFittings[l - 2])}` : ''}`,
          `${num(rules.outputByLevel[l - 1] ?? 0)}× a new one`,
          num(rules.workforceByLevel[l - 1] ?? 0),
        ])
    )}</div>
<h2>Clearing</h2>
<div class="scroll">${table(
      ['Blocker', 'Costs', 'Takes'],
      Object.values(defs.blockers).map(b => [esc(b.name), cost(b.baseCost), duration(b.baseSeconds)])
    )}</div>
<p class="note">At the edge of the landing ground. Each ring further in costs ${pct(rules.ringCostGrowth - 1)} more and takes ${pct(rules.ringTimeGrowth - 1)} longer.</p>
<h2>Finding the sky</h2>
<p>Finding islands is what moves the game on. ${rules.tiers
      .filter(t => t.minFound)
      .map(t => `${esc(t.name)} will not settle until ${t.minFound} islands have been found, counting home`)
      .join('; ')}. An island is found when a scout sights it.</p>`
  );
}

// --- go ----------------------------------------------------------------------

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'art'), { recursive: true });
writeFileSync(join(OUT, 'style.css'), CSS.trim() + '\n', 'utf8');
let pictures = 0;
if (existsSync(ART)) {
  for (const file of readdirSync(ART)) {
    // Only what a page shows: each building from its front corner, and the rooms.
    const name = file.replace(/\.[a-z]+$/, '');
    if (file.startsWith('room-') || buildings.some(b => b.id === name)) {
      copyFileSync(join(ART, file), join(OUT, 'art', file));
      pictures++;
    }
  }
}
buildIndex();
buildWelcome();
buildWorld();
buildBuildings();
buildPeople();
buildCoin();
buildSeasons();
buildIslands();
buildChallenges();
buildRules();
console.log(`Handbook written to ${OUT}`);
console.log(`  ${buildings.length} building pages, ${pictures} pictures, version ${stamp}`);
