/**
 * The first-time guide: one suggestion at a time for what to do next and why.
 *
 * It only ever suggests. Nothing in the game waits for the player to follow it,
 * and it can be switched off. It reads the state of the world and names the
 * earliest step on the usual path that has not been taken yet, so it is also
 * correct for a returning player or a save from before the guide existed.
 *
 * Besides steps there are tips: things about how the island works that are
 * worth saying once, when the player first meets them (a building too far from
 * its supplier, the first time ground gets tight). A tip is shown until the
 * player says "Got it", and then never again.
 */

import type { BuildingDef, Ctx, Run, World, WorldDef, WorldView } from '@skybound/sim';
import { NODE_NAME } from './look';

export interface Suggestion {
  /** Stable code for the step, so the screen can tell when it changes. */
  key: string;
  text: string;
  /** A thing to know, not a thing to do: shown once, and put away with "Got it". */
  tip?: true;
}

function has(ctx: Ctx, run: Run, kind: BuildingDef['kind']): boolean {
  return run.buildings.some(b => ctx.defs.buildings[b.type]?.kind === kind);
}

function named(ctx: Ctx, kind: BuildingDef['kind']): string {
  return Object.values(ctx.defs.buildings).find(b => b.kind === kind)?.name ?? kind;
}

function goodName(ctx: Ctx, id: string): string {
  return ctx.defs.goods.find(g => g.id === id)?.name ?? id;
}

/** The building, buildable here, that makes a good. */
function makerOf(ctx: Ctx, good: string): BuildingDef | undefined {
  return ctx.island.buildable.map(id => ctx.defs.buildings[id]).find(d => d?.produces?.good === good);
}

/**
 * A sentence on how to start making a good on this island, or null if it cannot
 * be made here. With `readyOnly`, null too when the ground for it is still buried.
 */
function howToMake(ctx: Ctx, run: Run, good: string, readyOnly = false): string | null {
  const maker = makerOf(ctx, good);
  if (!maker) return null;
  if (!maker.requiresNode) return `Build a ${maker.name}.`;
  const ground = NODE_NAME[maker.requiresNode] ?? maker.requiresNode;
  const keel = ctx.island.keel.y * run.gridSize + ctx.island.keel.x;
  let open = false;
  let buried = false;
  run.tiles.forEach((tile, i) => {
    if (tile.node !== maker.requiresNode || tile.gap || i === keel) return;
    if (tile.blocker === null) open = true;
    else buried = true;
  });
  if (open) return `Build a ${maker.name} on ${ground}.`;
  if (buried && !readyOnly) return `A ${maker.name} only works on ${ground}. Clear blockers showing a coloured dot to uncover some.`;
  return null;
}

/**
 * A need of the first tier that no building on this island makes. Whether the
 * buildings that do make it are keeping up is the warning line's job, not ours.
 */
function unmadeNeeds(ctx: Ctx, run: Run): string[] {
  const made = new Set(run.buildings.map(b => ctx.defs.buildings[b.type]?.produces?.good));
  return (ctx.defs.rules.tiers[0]?.needs ?? []).map(n => n.good).filter(good => !made.has(good));
}

/** Something about how the island works that the player has just run into and has not been told. */
function tipFor(ctx: Ctx, run: Run, view: NonNullable<WorldView['islands'][string]>, seen: readonly string[]): Suggestion | null {
  const { defs } = ctx;
  const haulRule = defs.rules.haul;
  const hold = named(ctx, 'warehouse');
  const dock = named(ctx, 'dock');

  // The worst haul on the island: this is what a red road means.
  if (haulRule && !seen.includes('tip-haul')) {
    let worst: { name: string; good: string; tiles: number; loss: number } | null = null;
    for (const b of run.buildings) {
      const haul = view.haul[b.id];
      if (haul && (!worst || haul.loss > worst.loss)) {
        worst = { name: defs.buildings[b.type]?.name ?? b.type, good: goodName(ctx, haul.good), tiles: haul.tiles, loss: haul.loss };
      }
    }
    if (worst) {
      return {
        key: 'tip-haul',
        tip: true,
        text:
          `The paths on the ground are goods being carried. A red one is a long haul: your ${worst.name} fetches its ${worst.good} from ${worst.tiles} tiles away, so it makes ${Math.round(worst.loss * 100)}% less. ` +
          `Within ${haulRule.freeTiles} tiles of whatever makes it, or of a ${hold} or ${dock}, it loses nothing. Drag it closer, or build a ${hold} beside it.`,
      };
    }
  }

  // Sizes, once the island is filling up and before the first big building has to be squeezed in.
  const big = (type: string) => {
    const size = defs.buildings[type]?.size;
    return size !== undefined && size.w * size.h > 1;
  };
  if (!seen.includes('tip-sizes') && run.buildings.length >= 5 && !run.buildings.some(b => big(b.type))) {
    const sized = ctx.island.buildable.map(id => defs.buildings[id]).filter((d): d is BuildingDef => !!d && big(d.id));
    const two = sized.find(d => d.size!.w * d.size!.h === 2);
    const four = sized.find(d => d.size!.w * d.size!.h === 4);
    if (two && four) {
      return {
        key: 'tip-sizes',
        tip: true,
        text:
          `Buildings take different amounts of ground, and the build menu shows each one’s size. A ${two.name} is two tiles long and a ${four.name} is two by two, ` +
          `so keep some ground clear together for them. You can drag buildings about at any time, and turn a long one from its panel.`,
      };
    }
  }

  // The Windbreak, once there are Roosts enough for one to pay.
  const service = ctx.island.buildable.map(id => defs.buildings[id]).find(d => d?.serves);
  if (service?.serves && !seen.includes('tip-service') && !run.buildings.some(b => defs.buildings[b.type]?.serves)) {
    const roosts = run.buildings.filter(b => defs.buildings[b.type]?.kind === 'dwelling').length;
    if (roosts >= 4) {
      return {
        key: 'tip-service',
        tip: true,
        text:
          `In open sky the wind keeps houses small. Every ${named(ctx, 'dwelling')} downwind of a ${service.name}, up to ${service.serves.reach} tiles, houses ${Math.round(service.serves.housing * 100)}% more people. ` +
          `The white arrows off the coast show which way the wind blows. It needs ${defs.rules.workforceByLevel[0]} workers of its own, so build one upwind of several: tap it afterwards to see the ground it shelters.`,
      };
    }
  }
  return null;
}

/**
 * @param seen keys of the tips the player has already put away
 */
export function suggest(
  def: WorldDef,
  world: World,
  worldView: WorldView,
  viewing: string,
  ctx: Ctx,
  seen: readonly string[] = []
): Suggestion | null {
  const run = world.islands[viewing];
  const view = worldView.islands[viewing];
  if (!run || !view) return null;
  const home = def.home.id;
  const atHome = viewing === home;
  const tiers = ctx.defs.rules.tiers;
  const people = tiers[0]?.name ?? 'people';
  const roost = named(ctx, 'dwelling');
  const dock = named(ctx, 'dock');

  if (worldView.milestones.some(m => m.reached && !m.claimed)) {
    return { key: 'claim', text: 'Your people have reached a milestone. Tap 👥 at the top and claim what it pays.' };
  }

  const ready = worldView.traders.find(t => t.canGive >= t.amount - t.delivered);
  if (ready) {
    return {
      key: `trader:${ready.id}`,
      text: `A passing ship wants ${ready.amount} ${goodName(ctx, ready.good)}, and you have it. Open World to deliver: it pays more than that is worth.`,
    };
  }

  // --- On any island: people first -----------------------------------------
  if (!has(ctx, run, 'dwelling')) {
    return {
      key: 'roost',
      text: `Tap empty ground and build a ${roost}. The ${people} who move in are your workers, and looking after them is what the game is about.`,
    };
  }
  for (const need of unmadeNeeds(ctx, run)) {
    // Something a ship already brings here is taken care of.
    const shipped = world.ships.some(
      s =>
        s.task.kind === 'route' &&
        ((s.task.to === viewing && s.task.good === need) || (s.task.from === viewing && s.task.returnGood === need))
    );
    if (shipped) continue;
    // Away from home, buried ground is a slow answer: a ship is the quick one.
    const how = howToMake(ctx, run, need, !atHome);
    if (how) return { key: `need:${need}`, text: `Your ${people} need ${goodName(ctx, need)}, and fewer stay without it. ${how}` };
    if (!atHome) {
      return {
        key: `supply:${need}`,
        text: `Nothing here makes ${goodName(ctx, need)} yet, and your ${people} need it. Open World and set a ship on a route to bring it from ${def.home.name}.`,
      };
    }
  }

  // --- Something worth knowing, once the people are looked after -------------
  const tip = tipFor(ctx, run, view, seen);
  if (tip) return tip;

  // --- A colony: hold it, then bring it home --------------------------------
  if (!atHome) {
    if (run.keelRiggedAt === null) {
      return {
        key: 'colony-keel',
        text: view.keel.reachable
          ? 'Tap the Keelstone and deliver what it asks for. Rigged, this island stops wandering: ships reach it twice as fast, and it can be sailed home.'
          : 'This island’s Keelstone is buried under its blockers. Clear toward it: until it is rigged, every ship here takes twice as long.',
      };
    }
    if (world.sailing?.islandId === viewing) return null;
    const homeRun = world.islands[home];
    if (homeRun && homeRun.keelRiggedAt === null) {
      return { key: 'home-keel-first', text: `To bring this island home, ${def.home.name}’s own Keelstone has to be rigged first.` };
    }
    return {
      key: 'sail',
      text: `You can keep supplying this island by ship, or bring it home for good: open World and look for “Bring an island home”. It joins ${def.home.name} as one piece of land.`,
    };
  }

  // --- Home: reach out ------------------------------------------------------
  const colonies = Object.keys(world.islands).length - 1;
  const joined = (run.parts?.length ?? 1) - 1;
  if (colonies + joined === 0) {
    if (!has(ctx, run, 'dock')) {
      return {
        key: 'dock',
        text: `${def.home.name} cannot make everything. Past a point you need metal, and there is none here. Build a ${dock} when you can spare the goods, so you can go and look for some. It stands on two tiles by two.`,
      };
    }
    if (world.ships.length === 0) {
      return { key: 'ship', text: 'Open World (top right) and build a ship. It can scout for islands, carry a landing party, or run goods between islands.' };
    }
    // Nothing to suggest while the only ships are still being built or already out.
    if (!world.ships.some(s => s.task.kind === 'idle')) return null;
    if (world.sighted.length === 0) {
      const out = world.ships.some(s => s.task.kind === 'scout');
      return out
        ? null
        : { key: 'scout', text: 'Open World and send your ship scouting. Pick a direction and how far to look: nobody knows what is out there.' };
    }
    const landing = world.ships.some(s => s.task.kind === 'landing');
    return landing
      ? null
      : {
          key: 'land',
          text: worldView.sightings.some(s => !s.surveyed)
            ? 'Your scout sighted an island from a long way off. Open World: you can send a landing party blind, or scout again at the right distance to see its ground first.'
            : 'Your scout sighted an island. Open World to see what its ground is good for, then send a landing party when you can spare the kit.',
        };
  }

  if (run.keelRiggedAt === null) {
    return {
      key: 'home-keel',
      text: view.keel.reachable
        ? `Tap the Keelstone and deliver what it asks for. Rigged, ${def.home.name} holds steady: your ships travel twice as fast, and other islands can be joined to it.`
        : `${def.home.name}’s Keelstone is buried under the far blockers. Rigging it makes your ships twice as fast and lets other islands join.`,
    };
  }

  // --- Home: the next people ------------------------------------------------
  for (let tier = 1; tier < tiers.length; tier++) {
    const next = tiers[tier]!;
    if ((worldView.people[tier]?.count ?? 0) > 0) continue;
    const before = tiers[tier - 1]!;
    const extra = next.needs.filter(n => !before.needs.some(m => m.good === n.good)).map(n => goodName(ctx, n.good));
    const land = run.tiles.filter(t => !t.gap).length;
    const small = (next.minLand ?? 0) > land;
    return {
      key: `tier-${tier}`,
      text:
        `${next.name} are your next people.` +
        (extra.length > 0 ? ` They need ${extra.join(' and ')} as well.` : '') +
        (small
          ? ` They only settle on a bigger home than this: bring more islands home.`
          : ` Once you can supply them, tap a ${roost}${tier > 1 ? ` of ${before.name}` : ''} and raise it.`),
    };
  }
  return null;
}
