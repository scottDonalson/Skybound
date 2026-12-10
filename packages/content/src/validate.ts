import { z } from 'zod';
import { NODE_KINDS, type GameDefs, type Goods, type IslandDef, type NodeKind, type WorldDef } from '@skybound/sim';

/**
 * Content checks. Shape is checked with zod; references between tables are
 * checked by hand. Returns a list of problems, empty when the content is sound.
 */

const goodsSchema = z.record(z.string(), z.number().nonnegative());
const flowSchema = z.object({ good: z.string().min(1), perMinute: z.number().positive() });
const levelTable = z.array(z.number().positive()).min(1);

const defsSchema = z.object({
  rules: z.object({
    maxLevel: z.number().int().min(1),
    outputByLevel: levelTable,
    workforceByLevel: levelTable,
    dwellingCapacityByLevel: levelTable,
    priceGrowth: z.number().min(1),
    ringCostGrowth: z.number().min(1),
    ringTimeGrowth: z.number().min(1),
    cancelRefund: z.number().min(0).max(1),
    demolishRefund: z.number().min(0).max(1),
    upgradeCostByLevel: z.array(z.number().nonnegative()),
    upgradeFittings: z.array(goodsSchema),
    findShare: z.number().nonnegative(),
    richFindChance: z.number().min(0).max(1),
    richFindFactor: z.number().min(1),
    tiers: z
      .array(
        z.object({
          id: z.string().min(1),
          name: z.string().min(1),
          needs: z.array(flowSchema.extend({ from: z.number().int().positive().optional() })),
          promotionCost: goodsSchema,
          minLand: z.number().int().positive().optional(),
          tax: z.number().nonnegative().optional(),
          minFound: z.number().int().positive().optional(),
        })
      )
      .min(1),
    arrivalSeconds: z.number().positive(),
    departureSeconds: z.number().positive(),
    warehouseCapacity: z.number().nonnegative(),
    offlineCapSeconds: z.number().positive(),
    adjacencyBonus: z.number().nonnegative(),
    adjacencyMax: z.number().nonnegative(),
    auraBonus: z.number().nonnegative(),
    haul: z
      .object({ freeTiles: z.number().int().min(1), lossPerTile: z.number().positive().max(1), maxLoss: z.number().positive().max(0.9) })
      .optional(),
    stations: z
      .object({
        evenPoints: z.number().int().min(2),
        levelSeconds: z.array(z.number().positive()).min(1),
        levelBonus: z.number().nonnegative().max(0.5),
        wearSeconds: z.number().positive(),
        mendSeconds: z.number().positive(),
        wearLoss: z.number().nonnegative().max(0.9),
        findSeconds: z.number().positive(),
        findMinutes: z.number().positive(),
      })
      .optional(),
    coin: z
      .object({ upkeepPerTile: z.number().nonnegative(), upkeepPower: z.number().min(1).max(4).optional(),
        purse: z.object({ base: z.number().nonnegative(), perHead: z.array(z.number().nonnegative()) }).optional(),
      })
      .optional(),
    advancedLevel: z.number().int().min(1),
    tradeRateByLevel: z.array(z.number().positive().max(1)).min(1),
    crateIntervalSeconds: z.number().positive(),
    crateMinutes: z.number().positive(),
    crateMinimum: z.number().nonnegative(),
    crateClearSeconds: z.number().nonnegative(),
    crateClearShare: z.number().min(0).max(1).optional(),
  }),
  goods: z
    .array(z.object({ id: z.string().min(1), name: z.string().min(1), value: z.number().positive().optional(), money: z.literal(true).optional() }))
    .min(1),
  buildings: z.record(
    z.string(),
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      kind: z.enum(['extractor', 'processor', 'dwelling', 'warehouse', 'tradingPost', 'observatory', 'dock', 'shipyard', 'service']),
      edge: z.literal(true).optional(),
    serves: z.object({ reach: z.number().int().min(1).max(6), housing: z.number().positive().max(1) }).optional(),
      baseCost: goodsSchema,
      requiresNode: z.enum(NODE_KINDS as [NodeKind, ...NodeKind[]]).optional(),
      size: z.object({ w: z.number().int().min(1).max(3), h: z.number().int().min(1).max(3) }).optional(),
      produces: flowSchema.optional(),
      consumes: z.array(flowSchema).optional(),
      workforceTier: z.number().int().nonnegative().optional(),
      advanced: z
        .object({ inputFactor: z.number().positive().optional(), outputFactor: z.number().positive().optional() })
        .optional(),
    })
  ),
  blockers: z.record(
    z.string(),
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      family: z.enum(['cloudbank', 'overgrowth', 'rockfall', 'ruin', 'stormwall']),
      baseCost: goodsSchema,
      baseSeconds: z.number().positive(),
    })
  ),
});

const islandSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  gridSize: z.number().int().min(3).max(9),
  tiles: z.array(
    z.object({
      blocker: z.string().optional(),
      node: z.enum(NODE_KINDS as [NodeKind, ...NodeKind[]]).optional(),
      gap: z.literal(true).optional(),
    })
  ),
  keel: z.object({
    x: z.number().int().nonnegative(),
    y: z.number().int().nonnegative(),
    stages: z.array(goodsSchema).min(1),
  }),
  wind: z.enum(['north', 'east', 'south', 'west']).optional(),
  buildable: z.array(z.string()).min(1),
  maxTier: z.number().int().nonnegative(),
  start: z.object({
    goods: goodsSchema,
    buildings: z.array(
      z.object({
        type: z.string(),
        x: z.number().int().nonnegative(),
        y: z.number().int().nonnegative(),
        level: z.number().int().min(1),
      })
    ),
    crews: z.number().int().min(1),
    baseWorkforce: z.number().int().nonnegative(),
  }),
  baseCaps: goodsSchema,
  costScale: z.number().positive(),
  timeScale: z.number().positive(),
});

function zodIssues(prefix: string, result: { success: boolean; error?: z.ZodError }): string[] {
  if (result.success || !result.error) return [];
  return result.error.issues.map(i => `${prefix}: ${i.path.join('.')}: ${i.message}`);
}

export function validateDefs(defs: GameDefs): string[] {
  const issues = zodIssues('defs', defsSchema.safeParse(defs));
  if (issues.length > 0) return issues;

  const goods = new Set(defs.goods.map(g => g.id));
  const checkGoods = (where: string, bag: Goods) => {
    for (const good in bag) if (!goods.has(good)) issues.push(`${where}: unknown good "${good}"`);
  };

  const { rules } = defs;
  for (const [name, table] of [
    ['outputByLevel', rules.outputByLevel],
    ['workforceByLevel', rules.workforceByLevel],
    ['dwellingCapacityByLevel', rules.dwellingCapacityByLevel],
  ] as const) {
    if (table.length !== rules.maxLevel) issues.push(`rules.${name}: needs ${rules.maxLevel} entries`);
  }
  if (rules.upgradeCostByLevel.length !== rules.maxLevel - 1) {
    issues.push(`rules.upgradeCostByLevel: needs ${rules.maxLevel - 1} entries`);
  }
  if (rules.upgradeFittings.length !== rules.maxLevel - 1) {
    issues.push(`rules.upgradeFittings: needs ${rules.maxLevel - 1} entries`);
  }
  rules.upgradeFittings.forEach((bag, i) => checkGoods(`upgrade fittings for level ${i + 2}`, bag));
  if (rules.tradeRateByLevel.length !== rules.maxLevel) {
    issues.push(`rules.tradeRateByLevel: needs ${rules.maxLevel} entries`);
  }
  rules.tiers.forEach((tier, i) => {
    for (const need of tier.needs) {
      if (!goods.has(need.good)) issues.push(`tier ${tier.id}: unknown need "${need.good}"`);
    }
    checkGoods(`tier ${tier.id} promotion cost`, tier.promotionCost);
    if (i === 0 && Object.keys(tier.promotionCost).length > 0) {
      issues.push(`tier ${tier.id}: the first tier cannot have a promotion cost`);
    }
  });

  for (const [key, b] of Object.entries(defs.buildings)) {
    if (b.id !== key) issues.push(`building ${key}: id is "${b.id}"`);
    checkGoods(`building ${key} cost`, b.baseCost);
    if (b.produces && !goods.has(b.produces.good)) issues.push(`building ${key}: unknown output`);
    for (const c of b.consumes ?? []) if (!goods.has(c.good)) issues.push(`building ${key}: unknown input`);
    if ((b.kind === 'extractor' || b.kind === 'processor') && !b.produces) {
      issues.push(`building ${key}: a ${b.kind} must produce something`);
    }
    if ((b.workforceTier ?? 0) >= rules.tiers.length) issues.push(`building ${key}: no such workforce tier`);
  }
  for (const [key, b] of Object.entries(defs.blockers)) {
    if (b.id !== key) issues.push(`blocker ${key}: id is "${b.id}"`);
    checkGoods(`blocker ${key} cost`, b.baseCost);
  }
  return issues;
}

export function validateIsland(defs: GameDefs, island: IslandDef): string[] {
  const where = `island ${island.id}`;
  const issues = zodIssues(where, islandSchema.safeParse(island));
  if (issues.length > 0) return issues;

  const size = island.gridSize;
  const goods = new Set(defs.goods.map(g => g.id));
  const checkGoods = (what: string, bag: Goods) => {
    for (const good in bag) if (!goods.has(good)) issues.push(`${where}: ${what}: unknown good "${good}"`);
  };

  if (island.tiles.length !== size * size) {
    issues.push(`${where}: expected ${size * size} tiles, got ${island.tiles.length}`);
    return issues;
  }
  island.tiles.forEach((t, i) => {
    if (t.blocker && !defs.blockers[t.blocker]) issues.push(`${where}: tile ${i}: unknown blocker "${t.blocker}"`);
    if (t.gap && (t.blocker || t.node)) issues.push(`${where}: tile ${i}: open sky cannot hold a blocker or a node`);
  });

  const { keel } = island;
  if (keel.x >= size || keel.y >= size) issues.push(`${where}: Keelstone is outside the grid`);
  const keelTile = keel.y * size + keel.x;
  if (island.tiles[keelTile]?.blocker) issues.push(`${where}: the Keelstone tile must not hold a blocker`);
  if (island.tiles[keelTile]?.gap) issues.push(`${where}: the Keelstone must stand on land`);
  keel.stages.forEach((stage, i) => checkGoods(`Keelstone stage ${i + 1}`, stage));

  for (const id of island.buildable) {
    if (!defs.buildings[id]) issues.push(`${where}: buildable "${id}" is not a building`);
  }
  if (island.maxTier >= defs.rules.tiers.length) issues.push(`${where}: maxTier is beyond the last citizen tier`);
  // Whoever works in a buildable building must be able to live here, and what they need must be makeable.
  for (const id of island.buildable) {
    const tier = defs.buildings[id]?.workforceTier ?? 0;
    if (tier > island.maxTier) issues.push(`${where}: ${id} needs a citizen tier this island does not allow`);
  }
  checkGoods('starting goods', island.start.goods);
  checkGoods('base caps', island.baseCaps);

  const taken = new Set<number>();
  let openTiles = 0;
  island.tiles.forEach((t, i) => {
    if (!t.blocker && !t.gap && i !== keelTile) openTiles++;
  });
  if (openTiles === 0) issues.push(`${where}: no open tiles to land on`);

  for (const b of island.start.buildings) {
    const def = defs.buildings[b.type];
    if (!def) issues.push(`${where}: starting building "${b.type}" is not a building`);
    const w = def?.size?.w ?? 1;
    const h = def?.size?.h ?? 1;
    if (b.x + w > size || b.y + h > size) {
      issues.push(`${where}: starting ${b.type} is outside the grid`);
      continue;
    }
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const index = (b.y + dy) * size + b.x + dx;
        if (island.tiles[index]?.blocker || index === keelTile) {
          issues.push(`${where}: starting ${b.type} at (${b.x}, ${b.y}) is not on open ground`);
        }
        if (def?.requiresNode && island.tiles[index]?.node !== def.requiresNode) {
          issues.push(`${where}: starting ${b.type} needs ${def.requiresNode}`);
        }
        if (taken.has(index)) issues.push(`${where}: two starting buildings at (${b.x + dx}, ${b.y + dy})`);
        taken.add(index);
      }
    }
    if (b.level > defs.rules.maxLevel) issues.push(`${where}: starting ${b.type} is above the maximum level`);
  }

  return issues;
}

/**
 * Which goods can be made with these buildings on ground offering these nodes.
 * Follows chains: a processor's output only counts once all its inputs do.
 */
function makeableWith(defs: GameDefs, buildable: string[], nodes: Set<string | undefined>): Set<string> {
  const made = new Set<string>();
  for (let changed = true; changed; ) {
    changed = false;
    for (const id of buildable) {
      const def = defs.buildings[id];
      if (!def?.produces || made.has(def.produces.good)) continue;
      if (def.requiresNode && !nodes.has(def.requiresNode)) continue;
      if ((def.consumes ?? []).some(c => !made.has(c.good))) continue;
      made.add(def.produces.good);
      changed = true;
    }
  }
  return made;
}

/**
 * The world as a whole: each island on its own, then what only makes sense
 * together. No island has to be self-sufficient, but between them the sky must
 * offer every node a building needs and a way to make everything anyone needs.
 */
export function validateWorld(world: WorldDef): string[] {
  const issues = validateDefs(world.defs);
  if (issues.length > 0) return issues;
  const all = [world.home, ...world.sky.map(s => s.island)];
  for (const island of all) issues.push(...validateIsland(world.defs, island));

  const goods = new Set(world.defs.goods.map(g => g.id));
  const checkGoods = (what: string, bag: Goods) => {
    for (const good in bag) if (!goods.has(good)) issues.push(`world: ${what}: unknown good "${good}"`);
  };

  const ids = new Set<string>();
  for (const island of all) {
    if (ids.has(island.id)) issues.push(`world: two islands are called "${island.id}"`);
    ids.add(island.id);
  }
  for (const sky of world.sky) {
    if (!world.sectors.includes(sky.sector)) issues.push(`world: ${sky.island.id} is in unknown sector "${sky.sector}"`);
    if (!Number.isInteger(sky.distance) || sky.distance < 1) issues.push(`world: ${sky.island.id} needs a distance of 1 or more`);
    if (sky.distance > world.rules.maxScoutRange + Math.max(0, ...world.rules.shipyardRange)) {
      issues.push(`world: ${sky.island.id} is beyond scouting range, even with the best Shipyard`);
    }
    checkGoods(`${sky.island.id} landing kit`, sky.landingKit);
    checkGoods(`${sky.island.id} sail cost`, sky.sailCost);
    // Sails are paid for from the island's own stock, so it must be able to hold the price.
    for (const good in sky.sailCost) {
      if ((sky.island.baseCaps[good] ?? 0) < (sky.sailCost[good] ?? 0)) {
        issues.push(`world: ${sky.island.id} cannot store the ${good} its sails cost`);
      }
    }
  }
  if (!(world.rules.sailSeconds > 0)) issues.push('world: sailSeconds must be positive');
  checkGoods('ship cost', world.rules.shipCost);
  world.rules.shipFittings.forEach((bag, i) => checkGoods(`fittings for ship ${i + 1}`, bag));
  if (Object.keys(world.rules.shipFittings[0] ?? {}).length > 0) {
    issues.push('world: the first ship cannot need fittings, or nobody could ever leave home');
  }
  checkGoods('scout supplies', world.rules.scoutSupplies);

  const money = world.defs.goods.find(g => g.money)?.id;
  // The first ship, and a Skydock to build it at, must be affordable from home alone.
  const homeMakes = makeableWith(world.defs, world.home.buildable, new Set(world.home.tiles.map(t => t.node)));
  const dock = Object.values(world.defs.buildings).find(b => b.kind === 'dock');
  if (!dock) issues.push('world: no Skydock building is defined');
  for (const [what, bag] of [
    ['a ship', world.rules.shipCost],
    ['scouting', world.rules.scoutSupplies],
    ['a Skydock', dock?.baseCost ?? {}],
  ] as const) {
    for (const good in bag) {
      // Coin is paid by people wherever they live.
      if (!homeMakes.has(good) && good !== money) issues.push(`world: ${what} costs ${good}, which home cannot make`);
    }
  }
  if ((dock?.workforceTier ?? 0) !== 0) issues.push('world: the Skydock must be staffed by the first tier');

  // Stock stops a little short of a full store, so a price equal to the cap can
  // never be paid. The first steps away from home must fit with room to spare.
  const nearest = [...world.sky].sort((a, b) => a.distance - b.distance)[0];
  for (const [what, bag] of [
    ['a ship', world.rules.shipCost],
    ['a Skydock', dock?.baseCost ?? {}],
    ['the nearest landing kit', nearest?.landingKit ?? {}],
  ] as const) {
    for (const good in bag) {
      // Coin needs no storage.
      if (good !== money && (bag[good] ?? 0) > (world.home.baseCaps[good] ?? 0) * 0.9) {
        issues.push(`world: ${what} costs ${bag[good]} ${good}, too close to what home can store (${world.home.baseCaps[good] ?? 0})`);
      }
    }
  }

  // Across the whole sky: every node a building needs exists, and every need can be made.
  const nodes = new Set(all.flatMap(i => i.tiles.map(t => t.node)));
  for (const def of Object.values(world.defs.buildings)) {
    if (def.requiresNode && def.size && def.size.w * def.size.h > 1) {
      issues.push(`world: ${def.id} needs a node, which is one tile, but is bigger than one tile`);
    }
    if (def.requiresNode && !nodes.has(def.requiresNode)) {
      issues.push(`world: ${def.id} needs ${def.requiresNode}, which no island has`);
    }
  }
  const makeable = makeableWith(world.defs, Object.keys(world.defs.buildings), nodes);
  for (const tier of world.defs.rules.tiers) {
    for (const need of tier.needs) {
      if (!makeable.has(need.good)) issues.push(`world: nothing makes ${need.good}, which ${tier.name} need`);
    }
  }
  for (const island of all) {
    for (const stage of island.keel.stages) {
      for (const good in stage) {
        if (!makeable.has(good)) issues.push(`world: ${island.id}'s Keelstone asks for ${good}, which nothing makes`);
      }
    }
  }
  const challengeIds = new Set<string>();
  for (const c of world.challenges ?? []) {
    if (challengeIds.has(c.id)) issues.push(`world: two challenges called ${c.id}`);
    challengeIds.add(c.id);
    checkGoods(`challenge ${c.id} reward`, c.reward);
    if (c.goal.kind === 'build' && !world.defs.buildings[c.goal.building]) issues.push(`world: challenge ${c.id} asks for a building that does not exist`);
    if (c.goal.kind === 'build' && !world.home.buildable.includes(c.goal.building)) issues.push(`world: challenge ${c.id} asks for a building home cannot build`);
    if (c.goal.kind === 'people' && c.goal.tier >= world.defs.rules.tiers.length) issues.push(`world: challenge ${c.id} is for a tier that does not exist`);
    if (c.goal.kind === 'level' && c.goal.level > world.defs.rules.maxLevel) issues.push(`world: challenge ${c.id} asks for a level above the maximum`);
  }
  for (const m of world.milestones) {
    checkGoods(`milestone ${m.id} reward`, m.reward?.goods ?? {});
    if (m.tier >= world.defs.rules.tiers.length) issues.push(`world: milestone ${m.id} is for a tier that does not exist`);
  }
  return issues;
}
