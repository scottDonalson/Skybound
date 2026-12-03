/**
 * The parts of the game screen that are ordinary views: the bar of goods at the
 * top and the panel at the bottom that changes with what is selected.
 */

import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View as RNView } from 'react-native';
import {
  anchorFor,
  buildingAt,
  sizeOf,
  keelIndex,
  blockerCost,
  blockerSeconds,
  demolishRefund,
  dwellingCapacity,
  serviceReach,
  landCount,
  outputMultiplier,
  promotionCost,
  shortfall,
  tradeQuote,
  upgradeCost,
  workforceNeeded,
  type Action,
  type Ctx,
  type Goods,
  type Run,
  type View,
} from '@skybound/sim';
import {
  BUILDING_LOOK,
  BLOCKER_LOOK,
  FALLBACK_BLOCKER,
  FALLBACK_BUILDING,
  FAMILY_NAME,
  GOOD_ICON,
  NODE_NAME,
  formatDuration,
  formatGoods,
} from './look';

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

function Button({
  label,
  onPress,
  disabled,
  kind = 'primary',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  kind?: 'primary' | 'quiet' | 'danger';
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        kind === 'quiet' && styles.buttonQuiet,
        kind === 'danger' && styles.buttonDanger,
        disabled && styles.buttonDisabled,
      ]}
    >
      <Text style={[styles.buttonText, disabled && styles.buttonTextDisabled]}>{label}</Text>
    </TouchableOpacity>
  );
}

/** A cost, with each good coloured by whether there is enough of it. */
function Cost({ cost, goods }: { cost: Goods; goods: Goods }) {
  const entries = Object.entries(cost).filter(([, amount]) => amount > 0);
  if (entries.length === 0) return <Text style={styles.body}>Free</Text>;
  return (
    <Text style={styles.body}>
      {entries.map(([good, amount], i) => {
        const enough = (goods[good] ?? 0) + 1e-9 >= amount;
        // Colour says it, and so does a mark: not everyone can tell the red from the green.
        return (
          <Text key={good} style={enough ? styles.enough : styles.short}>
            {i > 0 ? '   ' : ''}
            {GOOD_ICON[good] ?? good} {amount}
            {enough ? '' : ' ✗'}
          </Text>
        );
      })}
    </Text>
  );
}

function rate(perMinute: number): string {
  const rounded = Math.round(perMinute * 10) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded}/min`;
}

// ---------------------------------------------------------------------------
// Top bar
// ---------------------------------------------------------------------------

export function Hud({ ctx, run, view, onMenu }: { ctx: Ctx; run: Run; view: View; onMenu: () => void }) {
  const goods = ctx.defs.goods.filter(g => (view.caps[g.id] ?? 0) > 0);
  const busy = run.crews.filter(c => c !== null);
  return (
    <RNView style={styles.hud}>
      <RNView style={styles.hudTop}>
        <Text style={styles.title}>{ctx.island.name}</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Menu and settings" onPress={onMenu} hitSlop={12}>
          <Text style={styles.menu}>☰</Text>
        </TouchableOpacity>
      </RNView>

      <RNView style={styles.goods}>
        {goods.map(g => {
          const amount = Math.floor(run.goods[g.id] ?? 0);
          const cap = view.caps[g.id] ?? 0;
          const net = view.rates[g.id]?.net ?? 0;
          const full = amount >= cap;
          return (
            <RNView key={g.id} style={styles.good}>
              <Text style={[styles.goodAmount, full && styles.full]}>
                {GOOD_ICON[g.id] ?? g.name} {amount}
                <Text style={styles.goodCap}>/{cap}</Text>
              </Text>
              <Text style={[styles.goodRate, net < -0.05 && styles.short, net > 0.05 && styles.enough]}>
                {full && net <= 0.05 ? 'full' : rate(net)}
              </Text>
            </RNView>
          );
        })}
      </RNView>

      {view.tiers
        .filter(t => t.capacity > 0 || t.count > 0 || t.demand > 0 || t.tier === 0)
        .map(t => (
          <Text key={t.tier} style={styles.hudLine}>
            👥 {t.name}: {t.count} here, room for {t.capacity} ·{' '}
            <Text style={t.supply < t.demand ? styles.short : undefined}>
              🛠 {t.supply} workers, {t.demand} needed
            </Text>
          </Text>
        ))}
      <Text style={styles.hudLine}>
        {busy.length > 0
          ? `⛏ Clearing, ${formatDuration(Math.min(...busy.map(c => c!.remaining)))} left`
          : '⛏ Crew idle'}
      </Text>
      {view.bottleneck && <Text style={styles.bottleneck}>⚠ {view.bottleneck}</Text>}
    </RNView>
  );
}

// ---------------------------------------------------------------------------
// Bottom panel
// ---------------------------------------------------------------------------

export interface PanelProps {
  ctx: Ctx;
  run: Run;
  view: View;
  tile: number | null;
  act: (action: Action) => void;
  close: () => void;
}

export function Panel(props: PanelProps) {
  const { ctx, run, view, tile } = props;

  if (tile === null) {
    const keelNote =
      run.keelRiggedAt !== null
        ? 'This island’s Keelstone is rigged. Open World for your people, ships and what the scouts have found.'
        : view.keel.reachable
          ? 'The Keelstone is within reach. Tap it to deliver.'
          : 'Somewhere under the blockers is this island’s Keelstone, the heavy heart that holds it together. Rig it and the island holds steady.';
    return (
      <RNView style={styles.panel}>
        <Text style={styles.body}>
          Tap empty ground to build, a blocker to clear it, or a building for details. Drag a building onto its twin
          to merge.
        </Text>
        <Text style={styles.note}>{keelNote}</Text>
      </RNView>
    );
  }

  const x = tile % run.gridSize;
  const y = Math.floor(tile / run.gridSize);

  if (run.tiles[tile]?.gap) return null;
  if (tile === keelIndex(ctx.island)) return <KeelPanel {...props} />;
  if (run.tiles[tile]?.blocker) return <BlockerPanel {...props} x={x} y={y} />;
  const building = buildingAt(ctx.defs, run, x, y);
  if (building) return <BuildingPanel {...props} buildingId={building.id} />;
  return <BuildPanel {...props} x={x} y={y} />;
}

function Header({ title, subtitle, close }: { title: string; subtitle?: string; close: () => void }) {
  return (
    <RNView style={styles.header}>
      <RNView style={styles.headerText}>
        <Text style={styles.panelTitle}>{title}</Text>
        {subtitle ? <Text style={styles.note}>{subtitle}</Text> : null}
      </RNView>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={12}>
        <Text style={styles.close}>✕</Text>
      </TouchableOpacity>
    </RNView>
  );
}

function BuildPanel({ ctx, run, view, tile, act, close, x, y }: PanelProps & { x: number; y: number }) {
  const node = tile === null ? null : run.tiles[tile]?.node ?? null;
  return (
    <RNView style={styles.panel}>
      <Header
        title="Build"
        subtitle={node ? `This tile is ${NODE_NAME[node]}.` : 'Each one you buy makes the next of its kind cost more. Bigger buildings need clear ground beside this tile.'}
        close={close}
      />
      <ScrollView style={styles.list}>
        {ctx.island.buildable.map(id => {
          const def = ctx.defs.buildings[id];
          const price = view.prices[id];
          if (!def || !price) return null;
          const look = BUILDING_LOOK[id] ?? FALLBACK_BUILDING;
          const wrongGround = def.requiresNode !== undefined && def.requiresNode !== node;
          const wastesNode = node !== null && def.requiresNode === undefined;
          // How much ground it takes, and where it would go so that it covers the tile that was tapped.
          const size = sizeOf(ctx.defs, id);
          const sizeText = `${size.w}×${size.h}`;
          // A long building goes down the way it fits: the usual way if it can, turned if not.
          const straight = wrongGround ? null : anchorFor(ctx, run, id, x, y);
          const turned = straight === null && !wrongGround && size.w !== size.h ? anchorFor(ctx, run, id, x, y, undefined, true) : null;
          const spot = straight ?? turned;
          const noRoom = !wrongGround && spot === null;
          // Each purchase raises the price. Past what storage holds, the way to get more is to upgrade.
          const beyond = Object.keys(price.cost).filter(good => (price.cost[good] ?? 0) > (view.caps[good] ?? 0));
          const owned = run.buildings.filter(b => b.type === id).length;
          let detail = '';
          if (def.kind === 'dwelling') {
            // A Roost costs nothing to run, but the people in it do: say what each of them uses.
            const first = ctx.defs.rules.tiers[0];
            const upkeep = (first?.needs ?? [])
              .filter(n => n.from === undefined)
              .map(n => `${GOOD_ICON[n.good] ?? n.good} ${n.perMinute}`)
              .join(' ');
            detail = `Houses ${ctx.defs.rules.dwellingCapacityByLevel[0]} ${first?.name ?? 'people'}${upkeep ? `. Each uses ${upkeep} a minute` : ''}`;
          }
          else if (def.kind === 'warehouse') detail = `+${ctx.defs.rules.warehouseCapacity} storage for every good`;
          else if (def.kind === 'tradingPost') detail = 'Swap one good for another, at a loss';
          else if (def.kind === 'dock') detail = 'Lets you build ships, from the World screen';
          else if (def.kind === 'shipyard') detail = 'Every ship carries more and travels faster';
          else if (def.kind === 'observatory') detail = 'Shows what lies under blockers further in';
          else if (def.serves) detail = `Roosts within ${def.serves.reach} tiles house ${Math.round(def.serves.housing * 100)}% more`;
          else if (def.produces) {
            const inputs = (def.consumes ?? []).map(c => `${GOOD_ICON[c.good] ?? c.good} ${c.perMinute}`).join(' ');
            detail = `${inputs ? `${inputs} → ` : ''}${GOOD_ICON[def.produces.good] ?? def.produces.good} ${def.produces.perMinute}/min`;
          }
          const tierName = ctx.defs.rules.tiers[def.workforceTier ?? 0]?.name.toLowerCase() ?? 'workers';
          const workers = def.kind === 'dwelling' ? '' : ` · 🛠 ${ctx.defs.rules.workforceByLevel[0]} ${tierName}`;
          return (
            <RNView key={id} style={styles.row}>
              <RNView style={[styles.chip, { backgroundColor: look.colours.top }]}>
                <Text style={styles.chipText}>{look.label}</Text>
              </RNView>
              <RNView style={styles.rowText}>
                <Text style={styles.rowTitle}>
                  {def.name} <Text style={styles.size}>· {sizeText}</Text>
                </Text>
                <Text style={styles.note}>
                  {detail}
                  {workers}
                </Text>
                {wrongGround ? (
                  <Text style={styles.short}>Needs {NODE_NAME[def.requiresNode!]}</Text>
                ) : noRoom ? (
                  <Text style={styles.short}>
                    Needs {size.w}×{size.h} tiles of clear ground together. There is not that much around this tile.
                  </Text>
                ) : (
                  <Cost cost={price.cost} goods={run.goods} />
                )}
                {beyond.length > 0 && !wrongGround && !noRoom ? (
                  <Text style={styles.warn}>
                    Costs more {beyond.map(good => GOOD_ICON[good] ?? good).join(' ')} than you can store.{' '}
                    {owned >= 2
                      ? `Drag one ${def.name} onto another of the same level to upgrade them: that costs far less.`
                      : 'Build a Hold for more storage.'}
                  </Text>
                ) : null}
                {wastesNode && !wrongGround ? (
                  <Text style={styles.warn}>Would cover {NODE_NAME[node!]}. It can be moved later.</Text>
                ) : null}
              </RNView>
              <Button
                label="Build"
                disabled={wrongGround || noRoom || !price.affordable}
                onPress={() => spot && act({ type: 'build', building: id, x: spot.x, y: spot.y, ...(turned ? { turned: true } : {}) })}
              />
            </RNView>
          );
        })}
      </ScrollView>
    </RNView>
  );
}

const STALL_TEXT: Record<string, string> = {
  'no-input': 'Stopped: nothing to work with.',
  'storage-full': 'Stopped: storage is full.',
  'no-workers': 'Stopped: no workers.',
  paused: 'Switched off.',
};

function BuildingPanel({ ctx, run, view, act, close, buildingId }: PanelProps & { buildingId: number }) {
  const building = run.buildings.find(b => b.id === buildingId);
  const def = building ? ctx.defs.buildings[building.type] : undefined;
  if (!building || !def) return null;
  const { rules } = ctx.defs;
  const maxed = building.level >= rules.maxLevel;
  const twins = run.buildings.filter(b => b.id !== building.id && b.type === building.type && b.level === building.level);
  const stalled = view.stalled[building.id];
  const producing = def.kind === 'extractor' || def.kind === 'processor';

  const tier = building.tier ?? 0;
  const tierDef = rules.tiers[tier];
  const lines: string[] = [];
  if (def.kind === 'dwelling') {
    const extra = view.served[building.id] ?? 0;
    const plain = dwellingCapacity(ctx, building);
    const housed = dwellingCapacity(ctx, building, extra);
    lines.push(`Houses ${housed} ${tierDef?.name.toLowerCase() ?? 'citizens'}.`);
    const service = ctx.island.buildable.map(id => ctx.defs.buildings[id]).find(d => d?.serves);
    if (extra > 0) lines.push(`That is ${housed - plain} more than the usual ${plain}, for the ${service?.name ?? 'Windbreak'} within reach.`);
    else if (service?.serves) {
      lines.push(`No ${service.name} within reach. One within ${service.serves.reach} tiles would let it house ${Math.round(service.serves.housing * 100)}% more.`);
    }
  } else if (def.serves) {
    const reach = serviceReach(ctx.defs, building);
    const inReach = run.buildings.filter(b => ctx.defs.buildings[b.type]?.kind === 'dwelling' && view.served[b.id] !== undefined);
    lines.push(`Roosts within ${reach} tiles house ${Math.round(def.serves.housing * 100)}% more. The shaded ground is its reach.`);
    lines.push(inReach.length === 0 ? `No Roost on the island is in reach of a ${def.name} yet.` : `${inReach.length} of your Roosts ${inReach.length === 1 ? 'is' : 'are'} in reach of a ${def.name}.`);
    if (!maxed) lines.push('Each upgrade reaches one tile further.');
  } else if (def.kind === 'dock') {
    lines.push('Ships are built here. Open World to build, scout, land and set routes.');
  } else if (def.kind === 'shipyard') {
    lines.push('Your best Shipyard makes every ship carry more and travel faster. Upgrade it for more.');
  } else if (def.kind === 'tradingPost') {
    lines.push(`Trades keep ${Math.round((view.tradeRate ?? 0) * 100)}% of their value.`);
  } else if (def.kind === 'observatory') {
    lines.push(`Shows what blockers hide ${building.level} ${building.level === 1 ? 'tile' : 'tiles'} past the edge.`);
  } else if (def.kind === 'warehouse') {
    lines.push(`+${Math.round(rules.warehouseCapacity * outputMultiplier(ctx, building.level))} storage for every good.`);
  } else if (def.produces) {
    const full = def.produces.perMinute * outputMultiplier(ctx, building.level);
    const now = view.output[building.id] ?? 0;
    lines.push(
      `Making ${GOOD_ICON[def.produces.good] ?? def.produces.good} ${Math.round(now * 10) / 10}/min of a possible ${Math.round(full * 10) / 10}.`
    );
  }
  if (def.kind !== 'dwelling') {
    const who = rules.tiers[def.workforceTier ?? 0]?.name.toLowerCase() ?? 'workers';
    lines.push(`Needs ${workforceNeeded(ctx, { ...building, paused: false })} ${who}.`);
  }
  const size = sizeOf(ctx.defs, building.type, building.turned);
  if (size.w * size.h > 1) lines.push(`Stands on ${size.w}×${size.h} tiles.`);
  // What its neighbours add, and what carrying its inputs a long way takes off.
  const haul = view.haul[building.id];
  const bonus = (view.bonuses[building.id] ?? 0) + (haul?.loss ?? 0);
  if (bonus > 0.001) lines.push(`+${Math.round(bonus * 100)}% from its neighbours.`);
  else if (def.consumes && def.consumes.length > 0 && !haul) {
    lines.push(`Place it beside whatever makes its ${def.consumes.map(c => GOOD_ICON[c.good] ?? c.good).join(' ')} for +${Math.round(rules.adjacencyBonus * 100)}%.`);
  }
  if (haul && rules.haul) {
    lines.push(
      `Its ${GOOD_ICON[haul.good] ?? haul.good} is carried ${haul.tiles} tiles, so it makes ${Math.round(haul.loss * 100)}% less. ` +
        `Move it within ${rules.haul.freeTiles} tiles of whatever makes that, or of a Hold or Skydock, and it loses nothing.`
    );
  }
  if (def.advanced) {
    const what =
      def.advanced.inputFactor !== undefined
        ? `uses ${Math.round((1 - def.advanced.inputFactor) * 100)}% less`
        : `makes ${Math.round(((def.advanced.outputFactor ?? 1) - 1) * 100)}% more`;
    lines.push(
      building.level >= rules.advancedLevel
        ? `Advanced recipe: ${what}.`
        : `At level ${rules.advancedLevel} it ${what}.`
    );
  }
  if (building.level >= rules.maxLevel && def.produces) {
    lines.push(`Top level: producing neighbours get +${Math.round(rules.auraBonus * 100)}%.`);
  }

  // Promotion: only for Dwellings, only where the island allows a higher tier.
  const nextTier = rules.tiers[tier + 1];
  const canRise = def.kind === 'dwelling' && nextTier !== undefined && tier + 1 <= ctx.island.maxTier;
  const riseCost = canRise ? promotionCost(ctx, building) : {};
  const tierView = view.tiers[tier];
  const needsMet = (tierView?.satisfaction ?? 0) >= 0.99;
  const landShort = Math.max(0, (nextTier?.minLand ?? 0) - landCount(run));
  const riseShort = Object.keys(shortfall(run.goods, riseCost)).length > 0;
  const extraNeeds = nextTier
    ? nextTier.needs.filter(n => !tierDef?.needs.some(o => o.good === n.good)).map(n => GOOD_ICON[n.good] ?? n.good)
    : [];

  let mergeNote: string;
  if (maxed) mergeNote = 'Highest level.';
  else {
    const now = rules.outputByLevel[building.level - 1] ?? 1;
    const next = rules.outputByLevel[building.level] ?? now;
    const gain = Math.round((next / (2 * now) - 1) * 100);
    const pairWorkers = 2 * (rules.workforceByLevel[building.level - 1] ?? 0);
    const nextWorkers = rules.workforceByLevel[building.level] ?? pairWorkers;
    if (def.kind === 'dwelling') {
      mergeNote = `Upgrade: two of these become one that houses ${rules.dwellingCapacityByLevel[building.level]} where the pair housed ${2 * (rules.dwellingCapacityByLevel[building.level - 1] ?? 0)}, on one tile.`;
    } else if (def.produces) {
      mergeNote = `Upgrade: two of these become one that makes ${gain}% more than the pair, on one tile. It needs ${nextWorkers} workers where the pair needs ${pairWorkers}.`;
    } else {
      mergeNote = `Upgrade: two of these become one stronger one, on one tile. It needs ${nextWorkers} workers where the pair needs ${pairWorkers}.`;
    }
    mergeNote += twins.length > 0 ? ' Drag this onto its twin. It costs:' : ' No twin on the island yet. It will cost:';
  }

  return (
    <ScrollView style={styles.panel} contentContainerStyle={styles.panelScroll}>
      <Header
        title={`${def.kind === 'dwelling' && tier > 0 ? `${tierDef?.name} ` : ''}${def.name} · level ${building.level}`}
        close={close}
      />
      {lines.map(line => (
        <Text key={line} style={styles.body}>
          {line}
        </Text>
      ))}
      {stalled ? <Text style={styles.warn}>{STALL_TEXT[stalled]}</Text> : null}
      <Text style={styles.note}>{mergeNote}</Text>
      {!maxed ? <Cost cost={upgradeCost(ctx, building)} goods={run.goods} /> : null}
      {canRise && nextTier ? (
        <RNView style={styles.promote}>
          <Text style={styles.rowTitle}>Promote to {nextTier.name}</Text>
          <Text style={styles.note}>
            {nextTier.name} staff the advanced workplaces
            {extraNeeds.length > 0 ? ` and also need ${extraNeeds.join(' ')}` : ''}. They stop counting as{' '}
            {tierDef?.name.toLowerCase()}: you lose about {dwellingCapacity(ctx, building, view.served[building.id] ?? 0)} of those workers.
          </Text>
          <Cost cost={riseCost} goods={run.goods} />
          {!needsMet ? (
            <Text style={styles.warn}>{tierDef?.name} must have everything they need first.</Text>
          ) : null}
          {landShort > 0 ? (
            <Text style={styles.warn}>
              {nextTier.name} only settle on a bigger home: {landCount(run)} of {nextTier.minLand} tiles of land. Bring
              another island home.
            </Text>
          ) : null}
          <RNView style={styles.actions}>
            <Button
              label="Promote"
              disabled={!needsMet || riseShort || landShort > 0}
              onPress={() => act({ type: 'promote', id: building.id })}
            />
          </RNView>
        </RNView>
      ) : null}
      {def.kind === 'tradingPost' ? <TradeDesk ctx={ctx} run={run} act={act} /> : null}
      <RNView style={styles.actions}>
        {producing ? (
          <Button
            kind="quiet"
            label={building.paused ? 'Switch on' : 'Switch off'}
            onPress={() => act({ type: 'setPaused', id: building.id, paused: !building.paused })}
          />
        ) : null}
        {size.w !== size.h ? (
          <Button kind="quiet" label="Turn" onPress={() => act({ type: 'turn', id: building.id })} />
        ) : null}
        <Button
          kind="quiet"
          label="Take down"
          onPress={() => {
            const { refund, kept } = demolishRefund(ctx, run, building);
            const lost = Object.keys(refund).some(good => (kept[good] ?? 0) < (refund[good] ?? 0));
            const back = Object.values(kept).some(amount => amount > 0) ? formatGoods(kept) : 'nothing';
            Alert.alert(
              `Take down this ${def.name}?`,
              `It is gone for good${building.level > 1 ? ', upgrades and all' : ''}. You get back ${back}` +
                (lost ? `, not the full ${formatGoods(refund)}: there is no room to store the rest.` : '.') +
                (def.kind === 'dwelling' ? ' The people living here will leave.' : ''),
              [
                { text: 'Keep it', style: 'cancel' },
                {
                  text: 'Take down',
                  style: 'destructive',
                  onPress: () => {
                    act({ type: 'demolish', id: building.id });
                    close();
                  },
                },
              ]
            );
          }}
        />
      </RNView>
    </ScrollView>
  );
}

function BlockerPanel({ ctx, run, view, tile, act, close, x, y }: PanelProps & { x: number; y: number }) {
  const state = tile === null ? undefined : run.tiles[tile];
  const def = state?.blocker ? ctx.defs.blockers[state.blocker] : undefined;
  if (!state || !def || tile === null) return null;

  const cost = blockerCost(ctx, state);
  const seconds = blockerSeconds(ctx, state);
  const entry = view.frontier.find(f => f.tile === tile);
  const crewIndex = run.crews.findIndex(c => c?.tile === tile);
  const clearing = crewIndex >= 0 ? run.crews[crewIndex] : null;
  const seen = tile in view.hints;
  const hint = seen ? view.hints[tile] ?? null : null;
  const look = BLOCKER_LOOK[def.id] ?? FALLBACK_BLOCKER;

  let hintText = 'Nothing special shows from here.';
  if (!seen) hintText = 'Too far in to see what it hides. A Crow’s Nest would show it.';
  else if (hint === 'keel') hintText = 'This opens the way to the Keelstone.';
  else if (hint) hintText = `There is ${NODE_NAME[hint]} underneath.`;

  let action: React.ReactNode;
  if (clearing) {
    action = (
      <>
        <Text style={styles.body}>Clearing: {formatDuration(clearing.remaining)} left.</Text>
        <RNView style={styles.actions}>
          <Button kind="danger" label="Cancel (half back)" onPress={() => act({ type: 'cancelClear', crew: crewIndex })} />
        </RNView>
      </>
    );
  } else if (!entry) {
    action = <Text style={styles.warn}>Clear a path to it first.</Text>;
  } else {
    const missing = shortfall(run.goods, cost);
    const short = Object.keys(missing).length > 0;
    const busy = view.freeCrews === 0;
    action = (
      <>
        {busy ? <Text style={styles.warn}>Your crew is busy.</Text> : null}
        {short ? <Text style={styles.warn}>Short by {formatGoods(missing)}.</Text> : null}
        <RNView style={styles.actions}>
          <Button label="Clear" disabled={busy || short} onPress={() => act({ type: 'startClear', x, y })} />
        </RNView>
      </>
    );
  }

  return (
    <RNView style={styles.panel}>
      <RNView style={styles.header}>
        <RNView style={[styles.chip, { backgroundColor: look.top }]} />
        <RNView style={styles.headerText}>
          <Text style={styles.panelTitle}>{def.name}</Text>
          <Text style={styles.note}>
            {FAMILY_NAME[def.family]} · {formatDuration(seconds)} to clear
          </Text>
        </RNView>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={12}>
          <Text style={styles.close}>✕</Text>
        </TouchableOpacity>
      </RNView>
      <Cost cost={cost} goods={run.goods} />
      <Text style={styles.note}>{hintText}</Text>
      {seen && state.find ? <Text style={styles.body}>Holds a find: {formatGoods(state.find)}</Text> : null}
      {action}
    </RNView>
  );
}

/** Swap goods at the Trading Post. */
function TradeDesk({ ctx, run, act }: { ctx: Ctx; run: Run; act: (action: Action) => void }) {
  const tradable = ctx.defs.goods.filter(g => (g.value ?? 0) > 0 && (ctx.island.baseCaps[g.id] ?? 0) > 0);
  const [from, setFrom] = useState(tradable[0]?.id ?? '');
  const [to, setTo] = useState(tradable[1]?.id ?? '');
  const have = Math.floor(run.goods[from] ?? 0);
  const amounts = [10, 50, have].filter((n, i, all) => n > 0 && n <= have && all.indexOf(n) === i);

  const pick = (label: string, value: string, set: (id: string) => void) => (
    <RNView style={styles.tradeRow}>
      <Text style={styles.tradeLabel}>{label}</Text>
      {tradable.map(g => (
        <TouchableOpacity
          key={g.id}
          onPress={() => set(g.id)}
          style={[styles.tradeChip, g.id === value && styles.tradeChipOn]}
        >
          <Text style={styles.tradeChipText}>{GOOD_ICON[g.id] ?? g.name}</Text>
        </TouchableOpacity>
      ))}
    </RNView>
  );

  return (
    <RNView style={styles.promote}>
      <Text style={styles.rowTitle}>Trade</Text>
      {pick('Give', from, setFrom)}
      {pick('Get', to, setTo)}
      <RNView style={styles.actions}>
        {amounts.length === 0 || from === to ? (
          <Text style={styles.note}>Pick two different goods, one of which you have.</Text>
        ) : (
          amounts.map(amount => {
            const quote = tradeQuote(ctx, run, from, to, amount);
            return (
              <RNView key={amount} style={styles.tradeButton}>
                <Button
                  kind="quiet"
                  disabled={!quote}
                  label={
                    quote
                      ? `${GOOD_ICON[from] ?? from} ${quote.give} → ${GOOD_ICON[to] ?? to} ${quote.receive}`
                      : `${amount}: no deal`
                  }
                  onPress={() => act({ type: 'trade', from, to, amount })}
                />
              </RNView>
            );
          })
        )}
      </RNView>
    </RNView>
  );
}

function KeelPanel({ ctx, run, view, act, close }: PanelProps) {
  const { keel } = view;
  const required = keel.required;
  return (
    <RNView style={styles.panel}>
      <Header
        title="The Keelstone"
        subtitle={
          required
            ? `Stage ${keel.stage + 1} of ${keel.totalStages}. Until it is rigged this island wanders, and every ship to or from here takes twice as long.`
            : 'Rigged. The island holds steady and ships find it at full speed.'
        }
        close={close}
      />
      {!keel.reachable ? <Text style={styles.warn}>Clear a path to the Keelstone before delivering.</Text> : null}
      {required
        ? Object.entries(required).map(([good, amount]) => {
            const delivered = keel.delivered[good] ?? 0;
            const have = Math.floor(run.goods[good] ?? 0);
            const remaining = amount - delivered;
            const give = Math.min(have, remaining);
            const name = ctx.defs.goods.find(g => g.id === good)?.name ?? good;
            return (
              <RNView key={good} style={styles.row}>
                <RNView style={styles.rowText}>
                  <Text style={styles.rowTitle}>
                    {GOOD_ICON[good] ?? ''} {name}: {delivered}/{amount}
                  </Text>
                  <Text style={styles.note}>You have {have}.</Text>
                </RNView>
                <Button
                  label={remaining <= 0 ? 'Done' : give > 0 ? `Deliver ${give}` : 'Deliver'}
                  disabled={!keel.reachable || give <= 0}
                  onPress={() => act({ type: 'deliver', good })}
                />
              </RNView>
            );
          })
        : null}
      {required ? (
        <Text style={styles.note}>Goods given to the Keelstone are gone: weigh it against building and clearing.</Text>
      ) : null}
    </RNView>
  );
}

// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  hud: { backgroundColor: '#152232', paddingHorizontal: 12, paddingBottom: 8 },
  hudTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  menu: { color: '#FFFFFF', fontSize: 22, paddingHorizontal: 4 },
  goods: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  good: { marginRight: 14, marginBottom: 2 },
  goodAmount: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  goodCap: { color: '#8DA2B8', fontSize: 12, fontWeight: '400' },
  goodRate: { color: '#8DA2B8', fontSize: 11 },
  full: { color: '#7FB7FF' },
  hudLine: { color: '#C8D5E2', fontSize: 12, marginTop: 4 },
  bottleneck: { color: '#FFD166', fontSize: 12, marginTop: 3 },

  panel: { backgroundColor: '#152232', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 18, maxHeight: 360 },
  panelScroll: { paddingBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  headerText: { flex: 1 },
  panelTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  close: { color: '#C8D5E2', fontSize: 18, paddingLeft: 12 },
  body: { color: '#E6EEF5', fontSize: 14, marginTop: 2 },
  note: { color: '#9FB2C6', fontSize: 12, marginTop: 2 },
  warn: { color: '#FFD166', fontSize: 13, marginTop: 4 },
  enough: { color: '#7BE0A1' },
  short: { color: '#FF8A80' },
  list: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#2B3B4E' },
  rowText: { flex: 1, paddingRight: 8 },
  rowTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  size: { color: '#9FB2C6', fontWeight: '400', fontSize: 13 },
  chip: { width: 28, height: 28, borderRadius: 6, marginRight: 10, alignItems: 'center', justifyContent: 'center' },
  chipText: { color: '#1F2430', fontWeight: '800' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  promote: { marginTop: 10, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#2B3B4E' },
  tradeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 6 },
  tradeLabel: { color: '#9FB2C6', fontSize: 12, width: 34 },
  tradeChip: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: '#22344A', marginRight: 6, marginBottom: 4 },
  tradeChipOn: { backgroundColor: '#3A86FF' },
  tradeChipText: { fontSize: 16 },
  tradeButton: { marginRight: 8, marginBottom: 6 },
  button: { backgroundColor: '#3A86FF', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8 },
  buttonQuiet: { backgroundColor: '#3B4B5E' },
  buttonDanger: { backgroundColor: '#B23A48' },
  buttonDisabled: { backgroundColor: '#2B3B4E' },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  buttonTextDisabled: { color: '#7C8EA1' },
});
