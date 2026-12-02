/**
 * The parts of the game screen that are ordinary views: the bar of goods at the
 * top and the panel at the bottom that changes with what is selected.
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View as RNView } from 'react-native';
import {
  beaconIndex,
  blockerCost,
  blockerSeconds,
  hintFor,
  outputMultiplier,
  shortfall,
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
      {entries.map(([good, amount], i) => (
        <Text key={good} style={(goods[good] ?? 0) + 1e-9 >= amount ? styles.enough : styles.short}>
          {i > 0 ? '   ' : ''}
          {GOOD_ICON[good] ?? good} {amount}
        </Text>
      ))}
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
        <TouchableOpacity onPress={onMenu} hitSlop={12}>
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

      <Text style={styles.hudLine}>
        👥 {view.population.count}/{view.population.capacity} settlers · 🛠 {view.workforce.supply}/
        {view.workforce.demand} workers ·{' '}
        {busy.length > 0
          ? `⛏ clearing, ${formatDuration(Math.min(...busy.map(c => c!.remaining)))} left`
          : '⛏ crew idle'}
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
    const beaconNote = view.beacon.reachable
      ? 'The Beacon is within reach. Tap it to deliver.'
      : 'Clear a path to the golden Beacon to finish the island.';
    return (
      <RNView style={styles.panel}>
        <Text style={styles.body}>
          Tap empty ground to build, a blocker to clear it, or a building for details. Drag a building onto its twin
          to merge.
        </Text>
        <Text style={styles.note}>{beaconNote}</Text>
      </RNView>
    );
  }

  const x = tile % run.gridSize;
  const y = Math.floor(tile / run.gridSize);

  if (tile === beaconIndex(ctx.island)) return <BeaconPanel {...props} />;
  if (run.tiles[tile]?.blocker) return <BlockerPanel {...props} x={x} y={y} />;
  const building = run.buildings.find(b => b.x === x && b.y === y);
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
      <TouchableOpacity onPress={close} hitSlop={12}>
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
        subtitle={node ? `This tile is ${NODE_NAME[node]}.` : 'Each one you buy makes the next of its kind cost more.'}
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
          let detail = '';
          if (def.kind === 'dwelling') detail = `Houses ${ctx.defs.rules.dwellingCapacityByLevel[0]} settlers`;
          else if (def.kind === 'warehouse') detail = `+${ctx.defs.rules.warehouseCapacity} storage for every good`;
          else if (def.produces) {
            const inputs = (def.consumes ?? []).map(c => `${GOOD_ICON[c.good] ?? c.good} ${c.perMinute}`).join(' ');
            detail = `${inputs ? `${inputs} → ` : ''}${GOOD_ICON[def.produces.good] ?? def.produces.good} ${def.produces.perMinute}/min`;
          }
          const workers = def.kind === 'dwelling' ? '' : ` · 🛠 ${ctx.defs.rules.workforceByLevel[0]}`;
          return (
            <RNView key={id} style={styles.row}>
              <RNView style={[styles.chip, { backgroundColor: look.colours.top }]}>
                <Text style={styles.chipText}>{look.label}</Text>
              </RNView>
              <RNView style={styles.rowText}>
                <Text style={styles.rowTitle}>{def.name}</Text>
                <Text style={styles.note}>
                  {detail}
                  {workers}
                </Text>
                {wrongGround ? (
                  <Text style={styles.short}>Needs {NODE_NAME[def.requiresNode!]}</Text>
                ) : (
                  <Cost cost={price.cost} goods={run.goods} />
                )}
                {wastesNode && !wrongGround ? (
                  <Text style={styles.warn}>Would cover {NODE_NAME[node!]}. It can be moved later.</Text>
                ) : null}
              </RNView>
              <Button
                label="Build"
                disabled={wrongGround || !price.affordable}
                onPress={() => act({ type: 'build', building: id, x, y })}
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

  const lines: string[] = [];
  if (def.kind === 'dwelling') {
    lines.push(`Houses ${rules.dwellingCapacityByLevel[building.level - 1]} settlers.`);
  } else if (def.kind === 'warehouse') {
    lines.push(`+${Math.round(rules.warehouseCapacity * outputMultiplier(ctx, building.level))} storage for every good.`);
  } else if (def.produces) {
    const full = def.produces.perMinute * outputMultiplier(ctx, building.level);
    const now = view.output[building.id] ?? 0;
    lines.push(
      `Making ${GOOD_ICON[def.produces.good] ?? def.produces.good} ${Math.round(now * 10) / 10}/min of a possible ${Math.round(full * 10) / 10}.`
    );
  }
  if (def.kind !== 'dwelling') lines.push(`Needs ${workforceNeeded(ctx, { ...building, paused: false })} workers.`);

  let mergeNote: string;
  if (maxed) mergeNote = 'Highest level.';
  else {
    const now = rules.outputByLevel[building.level - 1] ?? 1;
    const next = rules.outputByLevel[building.level] ?? now;
    const loss = Math.round((1 - next / (2 * now)) * 100);
    mergeNote =
      def.kind === 'dwelling'
        ? `Merging two gives one tile back and houses ${rules.dwellingCapacityByLevel[building.level]} where the pair housed ${2 * (rules.dwellingCapacityByLevel[building.level - 1] ?? 0)}.`
        : `Merging two gives one tile back and costs about ${loss}% of their output.`;
    mergeNote += twins.length > 0 ? ' Drag this onto its twin.' : ' No twin on the island yet.';
  }

  return (
    <RNView style={styles.panel}>
      <Header title={`${def.name} · level ${building.level}`} close={close} />
      {lines.map(line => (
        <Text key={line} style={styles.body}>
          {line}
        </Text>
      ))}
      {stalled ? <Text style={styles.warn}>{STALL_TEXT[stalled]}</Text> : null}
      <Text style={styles.note}>{mergeNote}</Text>
      {producing ? (
        <RNView style={styles.actions}>
          <Button
            kind="quiet"
            label={building.paused ? 'Switch on' : 'Switch off'}
            onPress={() => act({ type: 'setPaused', id: building.id, paused: !building.paused })}
          />
        </RNView>
      ) : null}
    </RNView>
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
  const hint = entry ? hintFor(ctx, run, tile) : null;
  const look = BLOCKER_LOOK[def.id] ?? FALLBACK_BLOCKER;

  let hintText = 'Nothing special shows from here.';
  if (!entry) hintText = 'Too far in to see what it hides.';
  else if (hint === 'beacon') hintText = 'This opens the way to the Beacon.';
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
        <TouchableOpacity onPress={close} hitSlop={12}>
          <Text style={styles.close}>✕</Text>
        </TouchableOpacity>
      </RNView>
      <Cost cost={cost} goods={run.goods} />
      <Text style={styles.note}>{hintText}</Text>
      {action}
    </RNView>
  );
}

function BeaconPanel({ ctx, run, view, act, close }: PanelProps) {
  const { beacon } = view;
  const required = beacon.required;
  return (
    <RNView style={styles.panel}>
      <Header
        title="The Beacon"
        subtitle={
          required
            ? `Stage ${beacon.stage + 1} of ${beacon.totalStages}. Lighting the last stage completes the island.`
            : 'Lit.'
        }
        close={close}
      />
      {!beacon.reachable ? <Text style={styles.warn}>Clear a path to the Beacon before delivering.</Text> : null}
      {required
        ? Object.entries(required).map(([good, amount]) => {
            const delivered = beacon.delivered[good] ?? 0;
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
                  disabled={!beacon.reachable || give <= 0}
                  onPress={() => act({ type: 'deliver', good })}
                />
              </RNView>
            );
          })
        : null}
      <Text style={styles.note}>Goods given to the Beacon are gone: weigh it against building and clearing.</Text>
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

  panel: { backgroundColor: '#152232', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 18, maxHeight: 330 },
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
  chip: { width: 28, height: 28, borderRadius: 6, marginRight: 10, alignItems: 'center', justifyContent: 'center' },
  chipText: { color: '#1F2430', fontWeight: '800' },
  actions: { flexDirection: 'row', marginTop: 8 },
  button: { backgroundColor: '#3A86FF', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8 },
  buttonQuiet: { backgroundColor: '#3B4B5E' },
  buttonDanger: { backgroundColor: '#B23A48' },
  buttonDisabled: { backgroundColor: '#2B3B4E' },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  buttonTextDisabled: { color: '#7C8EA1' },
});
