/**
 * Everything the player can do. Each action is validated, applied to a copy of
 * the run, and appended to the run's log with the time it happened.
 */

import {
  EPSILON,
  add,
  beaconIndex,
  blockerCost,
  blockerSeconds,
  buildingAt,
  buildingPrice,
  canAfford,
  inGrid,
  isFrontier,
  isOpen,
  subtract,
  tileIndex,
  touchesOpen,
} from './rules';
import type { Action, ActionError, ActionResult, Ctx, Goods, Run } from './types';

const fail = (error: ActionError): ActionResult => ({ ok: false, error });

function logged(run: Run, action: Action): Run {
  return { ...run, log: [...run.log, { t: run.time, action }] };
}

function build(ctx: Ctx, run: Run, action: Extract<Action, { type: 'build' }>): ActionResult {
  const def = ctx.defs.buildings[action.building];
  if (!def || !ctx.island.buildable.includes(action.building)) return fail('not-buildable-here');
  if (!inGrid(run.gridSize, action.x, action.y)) return fail('outside-grid');
  const index = tileIndex(run.gridSize, action.x, action.y);
  if (!isOpen(ctx.island, run.tiles, index)) return fail('tile-not-open');
  if (buildingAt(run, action.x, action.y)) return fail('tile-occupied');
  if (def.requiresNode && run.tiles[index]?.node !== def.requiresNode) return fail('needs-node');

  const price = buildingPrice(ctx, run, def);
  if (!canAfford(run.goods, price)) return fail('cannot-afford');

  return {
    ok: true,
    run: {
      ...run,
      goods: subtract(run.goods, price),
      buildings: [...run.buildings, { id: run.nextBuildingId, type: def.id, level: 1, x: action.x, y: action.y }],
      nextBuildingId: run.nextBuildingId + 1,
      purchases: { ...run.purchases, [def.id]: (run.purchases[def.id] ?? 0) + 1 },
    },
  };
}

function move(ctx: Ctx, run: Run, action: Extract<Action, { type: 'move' }>): ActionResult {
  const building = run.buildings.find(b => b.id === action.id);
  if (!building) return fail('no-such-building');
  if (!inGrid(run.gridSize, action.x, action.y)) return fail('outside-grid');
  const index = tileIndex(run.gridSize, action.x, action.y);
  if (!isOpen(ctx.island, run.tiles, index)) return fail('tile-not-open');
  if (buildingAt(run, action.x, action.y)) return fail('tile-occupied');
  const def = ctx.defs.buildings[building.type];
  if (def?.requiresNode && run.tiles[index]?.node !== def.requiresNode) return fail('needs-node');

  return {
    ok: true,
    run: {
      ...run,
      buildings: run.buildings.map(b => (b.id === building.id ? { ...b, x: action.x, y: action.y } : b)),
    },
  };
}

function merge(ctx: Ctx, run: Run, action: Extract<Action, { type: 'merge' }>): ActionResult {
  if (action.sourceId === action.targetId) return fail('same-building');
  const source = run.buildings.find(b => b.id === action.sourceId);
  const target = run.buildings.find(b => b.id === action.targetId);
  if (!source || !target) return fail('no-such-building');
  if (source.type !== target.type || source.level !== target.level) return fail('different-buildings');
  if (source.level >= ctx.defs.rules.maxLevel) return fail('max-level');

  // The result stays on the tile that was dropped onto.
  return {
    ok: true,
    run: {
      ...run,
      buildings: run.buildings
        .filter(b => b.id !== source.id)
        .map(b => {
          if (b.id !== target.id) return b;
          const { paused: _was, ...rest } = b;
          return { ...rest, level: b.level + 1 };
        }),
    },
  };
}

function setPaused(ctx: Ctx, run: Run, action: Extract<Action, { type: 'setPaused' }>): ActionResult {
  const building = run.buildings.find(b => b.id === action.id);
  if (!building) return fail('no-such-building');
  const kind = ctx.defs.buildings[building.type]?.kind;
  if (kind !== 'extractor' && kind !== 'processor') return fail('cannot-pause');
  return {
    ok: true,
    run: {
      ...run,
      buildings: run.buildings.map(b => {
        if (b.id !== building.id) return b;
        const { paused: _was, ...rest } = b;
        return action.paused ? { ...rest, paused: true } : rest;
      }),
    },
  };
}

function startClear(ctx: Ctx, run: Run, action: Extract<Action, { type: 'startClear' }>): ActionResult {
  if (!inGrid(run.gridSize, action.x, action.y)) return fail('outside-grid');
  const index = tileIndex(run.gridSize, action.x, action.y);
  const tile = run.tiles[index];
  if (!tile || tile.blocker === null) return fail('no-blocker');
  if (!isFrontier(ctx.island, run.tiles, index)) return fail('not-frontier');
  if (run.crews.some(c => c?.tile === index)) return fail('already-clearing');
  const crew = run.crews.findIndex(c => c === null);
  if (crew < 0) return fail('no-free-crew');

  const cost = blockerCost(ctx, tile);
  if (!canAfford(run.goods, cost)) return fail('cannot-afford');
  const seconds = blockerSeconds(ctx, tile);

  return {
    ok: true,
    run: {
      ...run,
      goods: subtract(run.goods, cost),
      crews: run.crews.map((c, i) => (i === crew ? { tile: index, remaining: seconds, total: seconds, paid: cost } : c)),
    },
  };
}

function cancelClear(ctx: Ctx, run: Run, action: Extract<Action, { type: 'cancelClear' }>): ActionResult {
  const clearing = run.crews[action.crew];
  if (!clearing) return fail('crew-idle');
  const refund: Record<string, number> = {};
  for (const good in clearing.paid) {
    refund[good] = Math.floor((clearing.paid[good] ?? 0) * ctx.defs.rules.cancelRefund);
  }
  return {
    ok: true,
    run: {
      ...run,
      goods: add(run.goods, refund),
      crews: run.crews.map((c, i) => (i === action.crew ? null : c)),
    },
  };
}

function deliver(ctx: Ctx, run: Run, action: Extract<Action, { type: 'deliver' }>): ActionResult {
  const { beacon } = ctx.island;
  const stage = beacon.stages[run.beaconStage];
  if (!stage) return fail('completed');
  if (!touchesOpen(ctx.island, run.tiles, beaconIndex(ctx.island))) return fail('beacon-unreachable');

  const goods: Record<string, number> = { ...run.goods };
  const delivered: Record<string, number> = { ...run.beaconDelivered };
  let gave = false;
  for (const good in stage) {
    if (action.good !== undefined && action.good !== good) continue;
    const remaining = (stage[good] ?? 0) - (delivered[good] ?? 0);
    // Whole units only, so the Beacon's progress reads cleanly.
    const give = Math.min(Math.floor((goods[good] ?? 0) + EPSILON), remaining);
    if (give <= 0) continue;
    goods[good] = Math.max(0, (goods[good] ?? 0) - give);
    delivered[good] = (delivered[good] ?? 0) + give;
    gave = true;
  }
  if (!gave) return fail('nothing-to-deliver');

  const stageDone = Object.keys(stage).every(good => (delivered[good] ?? 0) + EPSILON >= (stage[good] ?? 0));
  if (!stageDone) {
    return { ok: true, run: { ...run, goods, beaconDelivered: delivered } };
  }
  const nextStage = run.beaconStage + 1;
  return {
    ok: true,
    run: {
      ...run,
      goods,
      beaconStage: nextStage,
      beaconDelivered: {},
      completedAt: nextStage >= beacon.stages.length ? run.time : null,
    },
  };
}

/** Validate and apply one action. The run is never mutated. */
export function applyAction(ctx: Ctx, run: Run, action: Action): ActionResult {
  if (run.completedAt !== null) return fail('completed');

  let result: ActionResult;
  switch (action.type) {
    case 'build':
      result = build(ctx, run, action);
      break;
    case 'move':
      result = move(ctx, run, action);
      break;
    case 'merge':
      result = merge(ctx, run, action);
      break;
    case 'setPaused':
      result = setPaused(ctx, run, action);
      break;
    case 'startClear':
      result = startClear(ctx, run, action);
      break;
    case 'cancelClear':
      result = cancelClear(ctx, run, action);
      break;
    case 'deliver':
      result = deliver(ctx, run, action);
      break;
  }
  return result.ok ? { ok: true, run: logged(result.run, action) } : result;
}

/** How much of a cost is still missing, per good. Empty when affordable. */
export function shortfall(goods: Goods, cost: Goods): Goods {
  const missing: Record<string, number> = {};
  for (const good in cost) {
    const short = (cost[good] ?? 0) - (goods[good] ?? 0);
    if (short > EPSILON) missing[good] = Math.ceil(short - EPSILON);
  }
  return missing;
}
