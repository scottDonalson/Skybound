import { z } from 'zod';
import type { GameDefs, Goods, IslandDef } from '@skybound/sim';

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
    settlerNeeds: z.array(flowSchema),
    arrivalSeconds: z.number().positive(),
    departureSeconds: z.number().positive(),
    warehouseCapacity: z.number().nonnegative(),
    offlineCapSeconds: z.number().positive(),
  }),
  goods: z.array(z.object({ id: z.string().min(1), name: z.string().min(1) })).min(1),
  buildings: z.record(
    z.string(),
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      kind: z.enum(['extractor', 'processor', 'dwelling', 'warehouse']),
      baseCost: goodsSchema,
      requiresNode: z.enum(['oreVein', 'fertileSoil']).optional(),
      produces: flowSchema.optional(),
      consumes: z.array(flowSchema).optional(),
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
    z.object({ blocker: z.string().optional(), node: z.enum(['oreVein', 'fertileSoil']).optional() })
  ),
  beacon: z.object({
    x: z.number().int().nonnegative(),
    y: z.number().int().nonnegative(),
    stages: z.array(goodsSchema).min(1),
  }),
  buildable: z.array(z.string()).min(1),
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
  for (const need of rules.settlerNeeds) {
    if (!goods.has(need.good)) issues.push(`rules.settlerNeeds: unknown good "${need.good}"`);
  }

  for (const [key, b] of Object.entries(defs.buildings)) {
    if (b.id !== key) issues.push(`building ${key}: id is "${b.id}"`);
    checkGoods(`building ${key} cost`, b.baseCost);
    if (b.produces && !goods.has(b.produces.good)) issues.push(`building ${key}: unknown output`);
    for (const c of b.consumes ?? []) if (!goods.has(c.good)) issues.push(`building ${key}: unknown input`);
    if ((b.kind === 'extractor' || b.kind === 'processor') && !b.produces) {
      issues.push(`building ${key}: a ${b.kind} must produce something`);
    }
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
  });

  const { beacon } = island;
  if (beacon.x >= size || beacon.y >= size) issues.push(`${where}: Beacon is outside the grid`);
  const beaconTile = beacon.y * size + beacon.x;
  if (island.tiles[beaconTile]?.blocker) issues.push(`${where}: the Beacon tile must not hold a blocker`);
  beacon.stages.forEach((stage, i) => checkGoods(`Beacon stage ${i + 1}`, stage));

  for (const id of island.buildable) {
    if (!defs.buildings[id]) issues.push(`${where}: buildable "${id}" is not a building`);
  }
  checkGoods('starting goods', island.start.goods);
  checkGoods('base caps', island.baseCaps);

  const taken = new Set<number>();
  let openTiles = 0;
  island.tiles.forEach((t, i) => {
    if (!t.blocker && i !== beaconTile) openTiles++;
  });
  if (openTiles === 0) issues.push(`${where}: no open tiles to land on`);

  for (const b of island.start.buildings) {
    const def = defs.buildings[b.type];
    const index = b.y * size + b.x;
    if (!def) issues.push(`${where}: starting building "${b.type}" is not a building`);
    if (b.x >= size || b.y >= size) {
      issues.push(`${where}: starting ${b.type} is outside the grid`);
      continue;
    }
    if (island.tiles[index]?.blocker || index === beaconTile) {
      issues.push(`${where}: starting ${b.type} at (${b.x}, ${b.y}) is not on open ground`);
    }
    if (def?.requiresNode && island.tiles[index]?.node !== def.requiresNode) {
      issues.push(`${where}: starting ${b.type} needs ${def.requiresNode}`);
    }
    if (taken.has(index)) issues.push(`${where}: two starting buildings at (${b.x}, ${b.y})`);
    taken.add(index);
    if (b.level > defs.rules.maxLevel) issues.push(`${where}: starting ${b.type} is above the maximum level`);
  }

  // Every node-bound building that can be built here needs somewhere to go.
  for (const id of island.buildable) {
    const node = defs.buildings[id]?.requiresNode;
    if (node && !island.tiles.some(t => t.node === node)) {
      issues.push(`${where}: ${id} is buildable but the island has no ${node}`);
    }
  }
  return issues;
}
