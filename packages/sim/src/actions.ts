/**
 * Everything the player can do. Each action is validated, applied to a copy of
 * the run, and appended to the run's log with the time it happened.
 */

import { nextFloat } from './rng';
import {
  EPSILON,
  add,
  keelIndex,
  blockerCost,
  blockerSeconds,
  placeError,
  anchorFor,
  sizeOf,
  buildingPrice,
  canAfford,
  dwellingCapacity,
  housingCapacity,
  housingBonuses,
  inGrid,
  isFrontier,
  isOpen,
  storageCaps,
  subtract,
  tileIndex,
  touchesOpen,
  tradeRate,
  upgradeCost,
  demolishRefund,
  landCount,
  brokenStation,
  findOf,
  hasStations,
  hurryCost,
  moneyOf,
} from './rules';
import { previewSecond } from './step';
import type { Action, ActionError, ActionResult, Building, Ctx, CrateReward, Goods, Run } from './types';

const fail = (error: ActionError): ActionResult => ({ ok: false, error });

function logged(run: Run, action: Action): Run {
  return { ...run, log: [...run.log, { t: run.time, f: run.foregroundTime, action }] };
}

function build(ctx: Ctx, run: Run, action: Extract<Action, { type: 'build' }>): ActionResult {
  const def = ctx.defs.buildings[action.building];
  if (!def || !ctx.island.buildable.includes(action.building)) return fail('not-buildable-here');
  const blocked = placeError(ctx, run, def.id, action.x, action.y, undefined, action.turned);
  if (blocked) return fail(blocked);
  const made: Building = { id: run.nextBuildingId, type: def.id, level: 1, x: action.x, y: action.y };
  const size = sizeOf(ctx.defs, def.id);
  if (action.turned && size.w !== size.h) made.turned = true;

  const price = buildingPrice(ctx, run, def);
  if (!canAfford(run.goods, price)) return fail('cannot-afford');

  return {
    ok: true,
    run: {
      ...run,
      goods: subtract(run.goods, price),
      buildings: [...run.buildings, made],
      nextBuildingId: run.nextBuildingId + 1,
      purchases: { ...run.purchases, [def.id]: (run.purchases[def.id] ?? 0) + 1 },
    },
  };
}

function move(ctx: Ctx, run: Run, action: Extract<Action, { type: 'move' }>): ActionResult {
  const building = run.buildings.find(b => b.id === action.id);
  if (!building) return fail('no-such-building');
  const blocked = placeError(ctx, run, building.type, action.x, action.y, building.id, building.turned);
  if (blocked) return fail(blocked);

  return {
    ok: true,
    run: {
      ...run,
      buildings: run.buildings.map(b => (b.id === building.id ? { ...b, x: action.x, y: action.y } : b)),
    },
  };
}

/** Turn a building a quarter, keeping it over the tile its corner is on if it has to shift to fit. */
function turn(ctx: Ctx, run: Run, action: Extract<Action, { type: 'turn' }>): ActionResult {
  const building = run.buildings.find(b => b.id === action.id);
  if (!building) return fail('no-such-building');
  const size = sizeOf(ctx.defs, building.type);
  if (size.w === size.h) return fail('cannot-turn');
  const turned = !building.turned;
  const spot = anchorFor(ctx, run, building.type, building.x, building.y, building.id, turned);
  if (!spot) return fail('no-room-to-turn');
  return {
    ok: true,
    run: {
      ...run,
      buildings: run.buildings.map(b => {
        if (b.id !== building.id) return b;
        const { turned: _was, ...rest } = b;
        return turned ? { ...rest, ...spot, turned: true } : { ...rest, ...spot };
      }),
    },
  };
}

function merge(ctx: Ctx, run: Run, action: Extract<Action, { type: 'merge' }>): ActionResult {
  if (action.sourceId === action.targetId) return fail('same-building');
  const source = run.buildings.find(b => b.id === action.sourceId);
  const target = run.buildings.find(b => b.id === action.targetId);
  if (!source || !target) return fail('no-such-building');
  if (source.type !== target.type || source.level !== target.level) return fail('different-buildings');
  // Dwellings of different tiers house different people.
  if ((source.tier ?? 0) !== (target.tier ?? 0)) return fail('different-buildings');
  if (source.level >= ctx.defs.rules.maxLevel) return fail('max-level');

  // Upgrading is paid for: the same goods could have cleared a blocker.
  const cost = upgradeCost(ctx, source);
  if (!canAfford(run.goods, cost)) return fail('cannot-afford');

  // The result stays on the tile that was dropped onto, switched on.
  return {
    ok: true,
    run: {
      ...run,
      goods: subtract(run.goods, cost),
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

function demolish(ctx: Ctx, run: Run, action: Extract<Action, { type: 'demolish' }>): ActionResult {
  const building = run.buildings.find(b => b.id === action.id);
  if (!building) return fail('no-such-building');
  const { kept } = demolishRefund(ctx, run, building);
  const goods: Record<string, number> = { ...run.goods };
  for (const good in kept) goods[good] = (goods[good] ?? 0) + (kept[good] ?? 0);
  // The next one of this type costs what it did before this one was bought.
  const bought = run.purchases[building.type] ?? 0;
  return {
    ok: true,
    run: {
      ...run,
      goods,
      buildings: run.buildings.filter(b => b.id !== building.id),
      purchases: bought > 0 ? { ...run.purchases, [building.type]: bought - 1 } : run.purchases,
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

function setCrew(ctx: Ctx, run: Run, action: Extract<Action, { type: 'setCrew' }>): ActionResult {
  const building = run.buildings.find(b => b.id === action.id);
  if (!building) return fail('no-such-building');
  const st = ctx.defs.rules.stations;
  if (!st || !hasStations(ctx, building)) return fail('bad-crew');
  const crew = action.crew;
  // Every job keeps someone, and nobody is left over.
  if (crew.length !== 3 || crew.some(n => !Number.isInteger(n) || n < 1) || crew[0]! + crew[1]! + crew[2]! !== 3 * st.evenPoints) {
    return fail('bad-crew');
  }
  const even = crew.every(n => n === st.evenPoints);
  return {
    ok: true,
    run: {
      ...run,
      buildings: run.buildings.map(b => {
        if (b.id !== building.id) return b;
        const { crew: _was, ...rest } = b;
        return even ? rest : { ...rest, crew: crew.slice() };
      }),
    },
  };
}

function mend(ctx: Ctx, run: Run, action: Extract<Action, { type: 'mend' }>): ActionResult {
  const building = run.buildings.find(b => b.id === action.id);
  if (!building) return fail('no-such-building');
  const st = ctx.defs.rules.stations;
  if (!st || brokenStation(st, building) < 0) return fail('not-broken');
  return {
    ok: true,
    run: {
      ...run,
      buildings: run.buildings.map(b => {
        if (b.id !== building.id) return b;
        const { wear: _was, ...rest } = b;
        return rest;
      }),
    },
  };
}

function collectFind(ctx: Ctx, run: Run, action: Extract<Action, { type: 'collectFind' }>): ActionResult {
  const building = run.buildings.find(b => b.id === action.id);
  if (!building) return fail('no-such-building');
  const st = ctx.defs.rules.stations;
  if (!st || !hasStations(ctx, building) || (building.found ?? 0) < st.findSeconds) return fail('nothing-found');
  // Like what a cleared blocker hides, a find is never lost to a full store: it can sit above the cap.
  const find = findOf(ctx, building);
  const goods: Record<string, number> = { ...run.goods };
  for (const good in find) goods[good] = (goods[good] ?? 0) + (find[good] ?? 0);
  return {
    ok: true,
    run: {
      ...run,
      goods,
      buildings: run.buildings.map(b => {
        if (b.id !== building.id) return b;
        const { found: _was, ...rest } = b;
        return rest;
      }),
    },
  };
}

/** What it costs to promote this Dwelling: the tier's price, scaled by how many it houses. */
export function promotionCost(ctx: Ctx, building: Building): Goods {
  const next = ctx.defs.rules.tiers[(building.tier ?? 0) + 1];
  if (!next) return {};
  const base = ctx.defs.rules.dwellingCapacityByLevel[0] ?? 1;
  const factor = dwellingCapacity(ctx, building) / base;
  const cost: Record<string, number> = {};
  for (const good in next.promotionCost) {
    cost[good] = Math.ceil((next.promotionCost[good] ?? 0) * factor - EPSILON);
  }
  return cost;
}

function promote(ctx: Ctx, run: Run, action: Extract<Action, { type: 'promote' }>): ActionResult {
  const building = run.buildings.find(b => b.id === action.id);
  if (!building) return fail('no-such-building');
  if (ctx.defs.buildings[building.type]?.kind !== 'dwelling') return fail('not-a-dwelling');
  const tier = building.tier ?? 0;
  const next = tier + 1;
  if (next > ctx.island.maxTier || next >= ctx.defs.rules.tiers.length) return fail('max-tier');
  if (landCount(run) < (ctx.defs.rules.tiers[next]?.minLand ?? 0)) return fail('island-too-small');
  // Only a household whose needs are met is ready to move up.
  if ((run.satisfaction[tier] ?? 0) < 0.99) return fail('needs-unmet');

  const cost = promotionCost(ctx, building);
  if (!canAfford(run.goods, cost)) return fail('cannot-afford');

  // The residents move up with the house: this Dwelling's share of its tier.
  const tierCapacity = housingCapacity(ctx, run.buildings)[tier] ?? 0;
  const here = dwellingCapacity(ctx, building, housingBonuses(ctx, run.buildings)[building.id] ?? 0);
  const share = tierCapacity > 0 ? here / tierCapacity : 0;
  const moved = (run.citizens[tier] ?? 0) * share;
  const citizens = run.citizens.slice();
  citizens[tier] = (citizens[tier] ?? 0) - moved;
  citizens[next] = (citizens[next] ?? 0) + moved;

  return {
    ok: true,
    run: {
      ...run,
      goods: subtract(run.goods, cost),
      citizens,
      buildings: run.buildings.map(b => (b.id === building.id ? { ...b, tier: next } : b)),
    },
  };
}

/** What `amount` of one good fetches of another at this island's Trading Post, or null. */
export function tradeQuote(
  ctx: Ctx,
  run: Run,
  from: string,
  to: string,
  amount: number
): { give: number; receive: number } | null {
  const rate = tradeRate(ctx, run.buildings);
  const fromValue = ctx.defs.goods.find(g => g.id === from)?.value ?? 0;
  const toValue = ctx.defs.goods.find(g => g.id === to)?.value ?? 0;
  if (rate === null || from === to || fromValue <= 0 || toValue <= 0) return null;
  const have = Math.floor((run.goods[from] ?? 0) + EPSILON);
  const offered = Math.min(Math.floor(amount), have);
  if (offered <= 0) return null;

  const perUnit = (fromValue / toValue) * rate;
  const space = Math.floor((storageCaps(ctx, run.buildings)[to] ?? 0) - (run.goods[to] ?? 0));
  const receive = Math.min(Math.floor(offered * perUnit + EPSILON), space);
  if (receive < 1) return null;
  // Do not take more than what was needed for the amount actually received.
  const give = Math.min(offered, Math.ceil(receive / perUnit - EPSILON));
  return { give, receive };
}

function trade(ctx: Ctx, run: Run, action: Extract<Action, { type: 'trade' }>): ActionResult {
  if (tradeRate(ctx, run.buildings) === null) return fail('no-trading-post');
  const quote = tradeQuote(ctx, run, action.from, action.to, action.amount);
  if (!quote) return fail('bad-trade');
  return {
    ok: true,
    run: {
      ...run,
      goods: add(subtract(run.goods, { [action.from]: quote.give }), { [action.to]: quote.receive }),
    },
  };
}

function openCrate(ctx: Ctx, run: Run): ActionResult {
  if (!run.crate.ready) return fail('no-crate');
  const { rules } = ctx.defs;
  const roll = nextFloat(run.rng);
  const opened = { rng: roll.state, crate: { timer: 0, ready: false } };

  // Sometimes, when a crew is mid-clear, the crate is a helping hand for them.
  const crewIndex = run.crews.findIndex(c => c !== null && c.remaining > 1);
  if (crewIndex >= 0 && roll.value < 0.35) {
    const clearing = run.crews[crewIndex]!;
    const seconds = Math.min(rules.crateClearSeconds, clearing.remaining - 1);
    const reward: CrateReward = { kind: 'crew', seconds };
    return {
      ok: true,
      run: {
        ...run,
        ...opened,
        lastCrate: reward,
        crews: run.crews.map((c, i) => (i === crewIndex && c ? { ...c, remaining: c.remaining - seconds } : c)),
      },
    };
  }

  // Otherwise: a burst of whichever good the island makes and is shortest of,
  // worth a few minutes of its own production.
  const tally = previewSecond(ctx, run);
  const caps = storageCaps(ctx, run.buildings);
  const currency = ctx.defs.goods[0]?.id ?? '';
  let best: string | null = null;
  let bestFill = Infinity;
  for (const good of ctx.defs.goods) {
    const cap = caps[good.id] ?? 0;
    const have = run.goods[good.id] ?? 0;
    const makes = (tally.produced[good.id] ?? 0) > 0 || good.id === currency;
    if (cap <= 0 || !makes || cap - have < 1) continue;
    const fill = have / cap;
    if (fill < bestFill) {
      bestFill = fill;
      best = good.id;
    }
  }
  if (best === null) {
    // Everything is full. The crate is opened and wasted, which is the player's call.
    return { ok: true, run: { ...run, ...opened, lastCrate: { kind: 'goods', good: currency, amount: 0 } } };
  }
  const perMinute = (tally.produced[best] ?? 0) * 60;
  const space = Math.floor((caps[best] ?? 0) - (run.goods[best] ?? 0));
  const amount = Math.min(space, Math.max(rules.crateMinimum, Math.round(perMinute * rules.crateMinutes)));
  return {
    ok: true,
    run: {
      ...run,
      ...opened,
      lastCrate: { kind: 'goods', good: best, amount },
      goods: add(run.goods, { [best]: amount }),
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

function hurryClear(ctx: Ctx, run: Run, action: Extract<Action, { type: 'hurryClear' }>): ActionResult {
  const clearing = run.crews[action.crew];
  if (!clearing) return fail('crew-idle');
  const money = moneyOf(ctx.defs);
  if (!ctx.defs.rules.coin || money === null) return fail('cannot-afford');
  const cost = { [money]: hurryCost(ctx, clearing.remaining) };
  if (!canAfford(run.goods, cost)) return fail('cannot-afford');
  // It is done on the next second, the same way as if the time had run out.
  return {
    ok: true,
    run: {
      ...run,
      goods: subtract(run.goods, cost),
      crews: run.crews.map((c, i) => (i === action.crew && c ? { ...c, remaining: 1 } : c)),
    },
  };
}

function deliver(ctx: Ctx, run: Run, action: Extract<Action, { type: 'deliver' }>): ActionResult {
  const { keel } = ctx.island;
  const stage = keel.stages[run.keelStage];
  if (!stage) return fail('keel-rigged');
  if (!touchesOpen(ctx.island, run.tiles, keelIndex(ctx.island))) return fail('keel-unreachable');

  const goods: Record<string, number> = { ...run.goods };
  const delivered: Record<string, number> = { ...run.keelDelivered };
  let gave = false;
  for (const good in stage) {
    if (action.good !== undefined && action.good !== good) continue;
    const remaining = (stage[good] ?? 0) - (delivered[good] ?? 0);
    // Whole units only, so the Keelstone's progress reads cleanly.
    const give = Math.min(Math.floor((goods[good] ?? 0) + EPSILON), remaining);
    if (give <= 0) continue;
    goods[good] = Math.max(0, (goods[good] ?? 0) - give);
    delivered[good] = (delivered[good] ?? 0) + give;
    gave = true;
  }
  if (!gave) return fail('nothing-to-deliver');

  const stageDone = Object.keys(stage).every(good => (delivered[good] ?? 0) + EPSILON >= (stage[good] ?? 0));
  if (!stageDone) {
    return { ok: true, run: { ...run, goods, keelDelivered: delivered } };
  }
  const nextStage = run.keelStage + 1;
  return {
    ok: true,
    run: {
      ...run,
      goods,
      keelStage: nextStage,
      keelDelivered: {},
      keelRiggedAt: nextStage >= keel.stages.length ? run.time : null,
    },
  };
}

/** Validate and apply one action. The run is never mutated. */
export function applyAction(ctx: Ctx, run: Run, action: Action): ActionResult {
  let result: ActionResult;
  switch (action.type) {
    case 'build':
      result = build(ctx, run, action);
      break;
    case 'move':
      result = move(ctx, run, action);
      break;
    case 'turn':
      result = turn(ctx, run, action);
      break;
    case 'merge':
      result = merge(ctx, run, action);
      break;
    case 'demolish':
      result = demolish(ctx, run, action);
      break;
    case 'setPaused':
      result = setPaused(ctx, run, action);
      break;
    case 'setCrew':
      result = setCrew(ctx, run, action);
      break;
    case 'mend':
      result = mend(ctx, run, action);
      break;
    case 'collectFind':
      result = collectFind(ctx, run, action);
      break;
    case 'promote':
      result = promote(ctx, run, action);
      break;
    case 'trade':
      result = trade(ctx, run, action);
      break;
    case 'openCrate':
      result = openCrate(ctx, run);
      break;
    case 'startClear':
      result = startClear(ctx, run, action);
      break;
    case 'cancelClear':
      result = cancelClear(ctx, run, action);
      break;
    case 'hurryClear':
      result = hurryClear(ctx, run, action);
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
