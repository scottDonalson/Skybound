/**
 * The parts of the game screen that are ordinary views: the bar of goods at the
 * top and the panel at the bottom that changes with what is selected.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View as RNView } from 'react-native';
import { Room } from './Inside';
import {
  anchorFor,
  buildingAt,
  sizeOf,
  keelIndex,
  blockerCost,
  blockerSeconds,
  demolishRefund,
  dwellingCapacity,
  crateClearSeconds,
  upkeepOf,
  serviceReach,
  landCount,
  outputMultiplier,
  promotionCost,
  shortfall,
  tradeQuote,
  upgradeCost,
  workforceNeeded,
  type Action,
  type Building,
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
  BROKEN,
  FALLBACK_JOBS,
  FAMILY_NAME,
  FINDS,
  JOBS,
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

export function Hud({ ctx, run, view, onMenu, season }: { ctx: Ctx; run: Run; view: View; onMenu: () => void; season?: string | null }) {
  // Folded by default: the map is what the screen is for. A tap on the bar opens the detail out.
  const [open, setOpen] = useState(false);
  const goods = ctx.defs.goods.filter(g => (view.caps[g.id] ?? 0) > 0 && !g.money);
  const busy = run.crews.filter(c => c !== null);
  // Folded, only what this island has or is making: a dozen goods at nought say nothing.
  const live = goods.filter(g => (run.goods[g.id] ?? 0) >= 1 || Math.abs(view.rates[g.id]?.net ?? 0) > 0.05);
  const people = view.tiers.reduce((n, t) => n + t.count, 0);
  const short = view.tiers.some(t => t.supply < t.demand);
  return (
    <RNView style={styles.hud}>
      <RNView style={styles.hudTop}>
        <TouchableOpacity
          style={styles.hudFold}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Show less about this island' : 'Show more about this island'}
          onPress={() => setOpen(!open)}
          hitSlop={8}
        >
          <Text style={styles.title}>
            {ctx.island.name} <Text style={styles.foldMark}>{open ? '▴' : '▾'}</Text>
          </Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Menu and settings" onPress={onMenu} hitSlop={12}>
          <Text style={styles.menu}>☰</Text>
        </TouchableOpacity>
      </RNView>

      {open ? (
        <>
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

          {season ? <Text style={styles.hudLine}>{season}</Text> : null}
          {view.coin ? (
            <Text
              style={styles.hudLine}
              accessibilityLabel={`Coin: ${Math.floor(view.coin.have)}. ${rate(view.coin.net)} a minute: ${Math.round(view.coin.tax * 10) / 10} in tax, less ${Math.round(view.coin.upkeep * 10) / 10} for upkeep.`}
            >
              {GOOD_ICON[view.coin.id] ?? 'Coin'}{' '}
              <Text style={view.coin.have >= view.coin.cap ? styles.full : undefined}>
                {Math.floor(view.coin.have).toLocaleString('en-US')}
                {Number.isFinite(view.coin.cap) ? <Text style={styles.goodCap}>/{view.coin.cap.toLocaleString('en-US')}</Text> : null}
              </Text>{' '}
              ·{' '}
              <Text style={view.coin.net > 0.05 ? styles.enough : view.coin.upkeep > 0 ? styles.short : undefined}>
                {view.coin.have >= view.coin.cap ? 'purse full' : rate(view.coin.net)}
              </Text>
              {'  '}(tax {Math.round(view.coin.tax * 10) / 10} − upkeep {Math.round(view.coin.upkeep * 10) / 10})
            </Text>
          ) : null}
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
        </>
      ) : (
        <TouchableOpacity activeOpacity={0.8} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Show more about this island">
          <RNView style={styles.goods}>
            {live.map(g => {
              const amount = Math.floor(run.goods[g.id] ?? 0);
              const cap = view.caps[g.id] ?? 0;
              const net = view.rates[g.id]?.net ?? 0;
              return (
                <Text key={g.id} style={[styles.hudChip, amount >= cap && styles.full, net < -0.05 && amount < cap && styles.short]}>
                  {GOOD_ICON[g.id] ?? g.name} {amount}
                  {net < -0.05 ? ' ↓' : ''}
                </Text>
              );
            })}
            {view.coin ? (
              <Text style={[styles.hudChip, view.coin.have >= view.coin.cap && styles.full]}>
                {GOOD_ICON[view.coin.id] ?? 'Coin'} {Math.floor(view.coin.have).toLocaleString('en-US')}
              </Text>
            ) : null}
            <Text style={[styles.hudChip, short && styles.short]}>👥 {people}</Text>
            <Text style={styles.hudChip}>⛏ {busy.length > 0 ? formatDuration(Math.min(...busy.map(c => c!.remaining))) : 'idle'}</Text>
          </RNView>
          {season ? (
            <Text style={styles.hudLine} numberOfLines={1}>
              {season}
            </Text>
          ) : null}
          {view.bottleneck ? (
            <Text style={styles.bottleneck} numberOfLines={1}>
              ⚠ {view.bottleneck}
            </Text>
          ) : null}
        </TouchableOpacity>
      )}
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
  /** Islands found so far, and how many each tier of citizen waits for. Not given in a Sprint. */
  discovery?: { found: number; tiers: { tier: number; name: string; minFound: number; open: boolean }[] };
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
          else if (def.kind === 'dock') detail = 'Lets you build ships, from the World screen. Edge of the island only';
          else if (def.kind === 'shipyard') detail = 'Every ship carries more and travels faster';
          else if (def.kind === 'observatory') detail = 'Shows what lies under blockers further in';
          else if (def.serves) detail = `Roosts downwind of it, up to ${def.serves.reach} tiles, house ${Math.round(def.serves.housing * 100)}% more`;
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
                ) : noRoom && def.edge ? (
                  <Text style={styles.short}>
                    Works over the side: it has to stand at the edge of the island, where there is open sky beside it.
                    {size.w * size.h > 1 ? ` It needs ${size.w}×${size.h} tiles of clear ground there.` : ''}
                  </Text>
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

/** A bar that fills to `share`, with a worker's dot running along it as fast as the job is going. */
function JobBar({ share }: { share: number }) {
  const along = useRef(new Animated.Value(0)).current;
  // In steps, so the run is not restarted by every small change.
  const pace = Math.ceil(Math.max(0, Math.min(1, share)) * 4) / 4;
  useEffect(() => {
    if (pace <= 0) {
      along.stopAnimation();
      along.setValue(0);
      return;
    }
    along.setValue(0);
    const loop = Animated.loop(
      Animated.timing(along, { toValue: 1, duration: 1100 / pace, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [along, pace]);
  const width = Math.round(Math.max(0, Math.min(1, share)) * JOB_BAR);
  return (
    <RNView style={styles.jobBar}>
      <RNView style={[styles.jobFill, { width }, share < 0.995 && styles.jobFillShort, share <= 0 && styles.jobFillStopped]} />
      <Animated.View
        style={[styles.jobDot, { transform: [{ translateX: along.interpolate({ inputRange: [0, 1], outputRange: [0, JOB_BAR - 8] }) }] }]}
      />
    </RNView>
  );
}

const JOB_BAR = 64;
const percent = (share: number) => `${Math.round(share * 100)}%`;

/**
 * The work board of a workplace: its three jobs and how each is going, who is working there, and
 * how much of what it could make it is making. Everything on it is read from the game as it stands.
 */
function WorkBoard({ ctx, run, view, building, act }: { ctx: Ctx; run: Run; view: View; building: Building; act: (action: Action) => void }) {
  const def = ctx.defs.buildings[building.type];
  if (!def?.produces) return null;
  const { rules } = ctx.defs;
  const work = view.work[building.id];
  const jobs = JOBS[building.type] ?? FALLBACK_JOBS;
  const who = rules.tiers[def.workforceTier ?? 0]?.name.toLowerCase() ?? 'workers';
  const needed = workforceNeeded(ctx, { ...building, paused: false });
  if (!work) {
    return (
      <RNView style={styles.board}>
        <Text style={styles.boardTitle}>Work board</Text>
        <Text style={styles.note}>
          {building.paused ? `Switched off. Its ${needed} ${who} are working elsewhere.` : 'Nothing here for it to work on.'}
        </Text>
      </RNView>
    );
  }
  const present = Math.round(needed * work.staffed * 10) / 10;
  const advanced = building.level >= rules.advancedLevel ? (def.advanced?.outputFactor ?? 1) : 1;
  const possible = def.produces.perMinute * outputMultiplier(ctx, building.level) * advanced;
  const running = possible > 0 ? (view.output[building.id] ?? 0) / possible : 0;
  const haul = view.haul[building.id];
  const inputs = (def.consumes ?? []).map(c => GOOD_ICON[c.good] ?? c.good).join(' ');
  const out = GOOD_ICON[def.produces.good] ?? def.produces.good;
  const idle = work.staffed <= 0;

  const rows: { job: string; share: number; detail: string }[] = [
    {
      job: jobs[0],
      share: idle ? 0 : work.intake,
      detail: idle
        ? 'Waiting for workers.'
        : !def.consumes || def.consumes.length === 0
          ? 'Needs nothing brought in.'
          : work.intake <= 0
            ? `No ${inputs} to take.`
            : work.intake < 0.995
              ? `Short of ${inputs}.`
              : haul
                ? `${GOOD_ICON[haul.good] ?? haul.good} carried ${haul.tiles} tiles: ${percent(haul.loss)} less made.`
                : `${inputs} arriving.`,
    },
    {
      job: jobs[1],
      share: work.staffed,
      detail: `${present} of ${needed} ${who} here.`,
    },
    {
      job: jobs[2],
      share: idle ? 0 : work.room,
      detail: idle
        ? 'Waiting for workers.'
        : work.room <= 0
          ? `No room to store ${out}.`
          : work.room < 0.995
            ? `Storage for ${out} is nearly full.`
            : `Room to store ${out}.`,
    },
  ];
  const bonus = view.bonuses[building.id] ?? 0;
  const st = view.stations[building.id];
  // Moving a point onto a job takes it from whichever other job has most; taking one off gives it to whichever has least.
  const shift = (job: number, by: 1 | -1) => {
    if (!st) return;
    const crew = st.crew.slice();
    const others = [0, 1, 2].filter(j => j !== job);
    const other = others.sort((a, b) => (by > 0 ? (crew[b] ?? 0) - (crew[a] ?? 0) : (crew[a] ?? 0) - (crew[b] ?? 0)))[0]!;
    if ((by > 0 ? crew[other] : crew[job]) === undefined || (by > 0 ? crew[other]! : crew[job]!) <= 1) return;
    crew[job] = (crew[job] ?? 0) + by;
    crew[other] = (crew[other] ?? 0) - by;
    act({ type: 'setCrew', id: building.id, crew });
  };
  const slowest = st ? st.pace.indexOf(Math.min(...st.pace)) : -1;
  const uneven = st ? Math.max(...st.pace) - Math.min(...st.pace) > 0.005 : false;
  return (
    <RNView style={styles.board}>
      <RNView style={styles.boardHead}>
        <Text style={styles.boardTitle}>Work board</Text>
        <Text style={styles.boardTitle}>Running at {percent(running)}</Text>
      </RNView>
      {rows.map((row, i) => (
        <RNView key={row.job} style={styles.job}>
          <JobBar share={row.share} />
          <RNView style={styles.jobText}>
            <Text style={styles.rowTitle}>
              {i + 1}. {row.job} · {percent(row.share)}
            </Text>
            <Text style={styles.note}>{row.detail}</Text>
            {st ? (
              <>
                <RNView style={styles.crewRow}>
                  <TouchableOpacity
                    style={styles.crewButton}
                    accessibilityRole="button"
                    accessibilityLabel={`Fewer of the crew on ${row.job}`}
                    onPress={() => shift(i, -1)}
                  >
                    <Text style={styles.crewButtonText}>−</Text>
                  </TouchableOpacity>
                  <Text style={styles.crewDots} accessibilityLabel={`${st.crew[i]} parts of the crew`}>
                    {'●'.repeat(st.crew[i] ?? 0)}
                  </Text>
                  <TouchableOpacity
                    style={styles.crewButton}
                    accessibilityRole="button"
                    accessibilityLabel={`More of the crew on ${row.job}`}
                    onPress={() => shift(i, 1)}
                  >
                    <Text style={styles.crewButtonText}>+</Text>
                  </TouchableOpacity>
                  <Text style={styles.note}>
                    {' '}
                    pace {percent(st.pace[i] ?? 0)}
                    {uneven && i === slowest ? ' · the slowest' : ''}
                  </Text>
                </RNView>
                <Text style={styles.note}>
                  {(st.levels[i] ?? 0) > 0 ? `${'★'.repeat(st.levels[i] ?? 0)} practised` : 'New station'}
                  {st.nextLevelIn[i] !== null && st.nextLevelIn[i] !== undefined ? ` · better after ${formatDuration(st.nextLevelIn[i]!)} more work` : ''}
                </Text>
                {st.broken === i ? (
                  <RNView style={styles.crewRow}>
                    <Text style={styles.warn}>🔧 {BROKEN[building.type]?.[i] ?? 'Something has broken'}. Mended in {formatDuration(st.mendIn)}. </Text>
                    <Button label="Mend now" onPress={() => act({ type: 'mend', id: building.id })} />
                  </RNView>
                ) : null}
              </>
            ) : null}
          </RNView>
        </RNView>
      ))}
      {st ? (
        <Text style={styles.note}>The slowest of the three jobs sets how much is made. Move the crew toward it.</Text>
      ) : null}
      {st?.findReady ? (
        <RNView style={styles.crewRow}>
          <Text style={styles.body}>
            ✨ {FINDS[building.type] ?? 'They turned something up'}: {formatGoods(st.find)}{' '}
          </Text>
          <Button label="Take it" onPress={() => act({ type: 'collectFind', id: building.id })} />
        </RNView>
      ) : st ? (
        <Text style={styles.note}>Next find after {formatDuration(st.findIn)} more work.</Text>
      ) : null}
      {Math.abs(bonus) > 0.001 ? (
        <Text style={styles.note}>
          Where it stands: {bonus > 0 ? '+' : '−'}
          {percent(Math.abs(bonus))} on what it makes.
        </Text>
      ) : null}
    </RNView>
  );
}

function BuildingPanel({ ctx, run, view, act, close, buildingId, discovery }: PanelProps & { buildingId: number }) {
  const [inside, setInside] = useState(false);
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
    if (extra > 0) lines.push(`That is ${housed - plain} more than the usual ${plain}, for standing in the lee of a ${service?.name ?? 'Windbreak'}.`);
    else if (service?.serves) {
      lines.push(`It stands in the open wind. A ${service.name} upwind of it, within ${service.serves.reach} tiles, would let it house ${Math.round(service.serves.housing * 100)}% more.`);
    }
  } else if (def.serves) {
    const reach = serviceReach(ctx.defs, building);
    const inReach = run.buildings.filter(b => ctx.defs.buildings[b.type]?.kind === 'dwelling' && view.served[b.id] !== undefined);
    lines.push(`Roosts downwind of it, up to ${reach} tiles, house ${Math.round(def.serves.housing * 100)}% more. The shaded ground is its lee; the white arrows off the coast show the wind.`);
    lines.push(inReach.length === 0 ? `No Roost on the island is in the lee of a ${def.name} yet.` : `${inReach.length} of your Roosts ${inReach.length === 1 ? 'is' : 'are'} in the lee of a ${def.name}.`);
    if (!maxed) lines.push('Each upgrade shelters one tile further downwind.');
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
  if (def.kind !== 'dwelling' && !producing) {
    const who = rules.tiers[def.workforceTier ?? 0]?.name.toLowerCase() ?? 'workers';
    lines.push(`Needs ${workforceNeeded(ctx, { ...building, paused: false })} ${who}.`);
  }
  if (view.coin) {
    const icon = GOOD_ICON[view.coin.id] ?? 'coin';
    const keep = upkeepOf(ctx, { ...building, paused: false });
    if (keep > 0) lines.push(building.paused ? `Costs nothing to keep while switched off (${icon} ${keep} a minute when on).` : `Costs ${icon} ${keep} a minute to keep, taken out of your tax.`);
    const pays = tierDef?.tax ?? 0;
    if (def.kind === 'dwelling' && pays > 0) {
      lines.push(`Its people pay ${icon} ${Math.round(dwellingCapacity(ctx, building, view.served[building.id] ?? 0) * pays * 10) / 10} a minute in tax when it is full and they have all they need.`);
      const holds = ctx.defs.rules.coin?.purse?.perHead[tier] ?? 0;
      if (holds > 0) lines.push(`It lets your purse hold ${icon} ${Math.round(dwellingCapacity(ctx, building, view.served[building.id] ?? 0) * holds)} more.`);
    }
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
      {producing ? (
        <RNView style={styles.actions}>
          <Button label="Look inside: the work board" onPress={() => setInside(true)} />
        </RNView>
      ) : null}
      {producing ? (
        <Modal visible={inside} animationType="slide" statusBarTranslucent onRequestClose={() => setInside(false)}>
          <ScrollView style={styles.inside} contentContainerStyle={styles.insideScroll}>
            <Header title={`Inside the ${def.name}`} subtitle={`Level ${building.level}`} close={() => setInside(false)} />
            <Room ctx={ctx} view={view} building={building} />
            {stalled ? <Text style={styles.warn}>{STALL_TEXT[stalled]}</Text> : null}
            <WorkBoard ctx={ctx} run={run} view={view} building={building} act={act} />
          </ScrollView>
        </Modal>
      ) : null}
      <Text style={styles.note}>{mergeNote}</Text>
      {!maxed ? <Cost cost={upgradeCost(ctx, building)} goods={run.goods} /> : null}
      {def.kind === 'dwelling' && nextTier && !canRise && discovery?.tiers[tier + 1]?.open === false ? (
        <Text style={styles.warn}>
          {nextTier.name} will not settle until you have found more of the sky: {discovery.found} of {discovery.tiers[tier + 1]!.minFound} islands,
          counting this one. Build a Skydock and a ship, and send it scouting from the World screen.
        </Text>
      ) : null}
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
        <Text style={styles.body}>
          {view.crate.ready
            ? `A Drift Crate is waiting. Drag it onto the crew and it saves them ${formatDuration(Math.min(crateClearSeconds(ctx, clearing.total), clearing.remaining - 1))}.`
            : 'Coin will not hurry them. A Drift Crate dragged onto the crew will.'}
        </Text>
        <RNView style={styles.actions}>
          {view.crate.ready && clearing.remaining > 1 ? (
            <Button label="Give them the crate" onPress={() => act({ type: 'openCrate', crew: crewIndex })} />
          ) : null}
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
  // Coin first: selling for it and buying with it is what a Mooring is mostly for.
  const tradable = [
    ...ctx.defs.goods.filter(g => g.money && (g.value ?? 0) > 0),
    ...ctx.defs.goods.filter(g => !g.money && (g.value ?? 0) > 0 && (ctx.island.baseCaps[g.id] ?? 0) > 0),
  ];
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
  hudFold: { flex: 1 },
  foldMark: { color: '#9FB2C6', fontSize: 14 },
  hudChip: { color: '#E6EEF5', fontSize: 14, fontWeight: '600', marginRight: 12, marginBottom: 2 },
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

  panel: { backgroundColor: '#152232', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 18, maxHeight: 280 },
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
  inside: { flex: 1, backgroundColor: '#17202C' },
  insideScroll: { padding: 14, paddingTop: 48, paddingBottom: 72, gap: 6 },
  board: { marginTop: 8, marginBottom: 6, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.07)' },
  boardHead: { flexDirection: 'row', justifyContent: 'space-between' },
  boardTitle: { color: '#FFE066', fontSize: 13, fontWeight: '700' },
  job: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 10, gap: 10 },
  crewRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 },
  crewButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  crewButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  crewDots: { color: '#FFE066', fontSize: 13, minWidth: 96, textAlign: 'center', letterSpacing: 1 },
  jobText: { flex: 1 },
  jobBar: { width: 64, height: 14, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden', justifyContent: 'center' },
  jobFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#3DDC84' },
  jobFillShort: { backgroundColor: '#FFD166' },
  jobFillStopped: { backgroundColor: '#FF5C5C' },
  jobDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#1F2430' },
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
