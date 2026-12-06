/**
 * The World screen: your people across every island, your ships, and what the
 * scouts have found. Everything that happens between islands is done here.
 */

import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  berth,
  berthHolds,
  berthOffsets,
  canAfford,
  islandName,
  landBounds,
  sailCost,
  sailSeconds,
  scoutCost,
  seamLength,
  type Run,
  type Side,
  scoutSeconds,
  travelSeconds,
  type Ship,
  type World,
  type WorldAction,
  type WorldDef,
  type WorldView,
} from '@skybound/sim';
import { GOOD_ICON, NODE_NAME, formatDuration, formatGoods, SEASON_LOOK, seasonEffects } from './look';

interface Props {
  visible: boolean;
  onClose: () => void;
  def: WorldDef;
  world: World;
  view: WorldView;
  viewing: string;
  act: (action: WorldAction) => void;
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={styles.chipText}>{label}</Text>
    </TouchableOpacity>
  );
}

function Button({ label, onPress, disabled, quiet }: { label: string; onPress: () => void; disabled?: boolean; quiet?: boolean }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, quiet && styles.buttonQuiet, disabled && styles.buttonDisabled]}
    >
      <Text style={[styles.buttonText, disabled && styles.buttonTextDisabled]}>{label}</Text>
    </TouchableOpacity>
  );
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Sides named for where they are on the map, which is drawn turned a quarter-turn-and-a-half. */
const SIDE_LABEL: { side: Side; label: string }[] = [
  { side: 'west', label: '↖ Upper left' },
  { side: 'north', label: '↗ Upper right' },
  { side: 'south', label: '↙ Lower left' },
  { side: 'east', label: '↘ Lower right' },
];

const PREVIEW_SIZE = 132;

/** A small picture of home with the newcomer set against it, turned the same way as the map. */
function BerthPreview({ host, guest, at, holds }: { host: Run; guest: Run; at: { x: number; y: number }; holds: boolean }) {
  const h = landBounds(host);
  const g = landBounds(guest);
  const minX = Math.min(h.minX, at.x + g.minX);
  const minY = Math.min(h.minY, at.y + g.minY);
  const maxX = Math.max(h.maxX, at.x + g.maxX);
  const maxY = Math.max(h.maxY, at.y + g.maxY);
  const span = Math.max(maxX - minX + 1, maxY - minY + 1);
  const cell = Math.max(3, Math.floor(PREVIEW_SIZE / span));
  const cells: React.ReactNode[] = [];
  const draw = (run: Run, dx: number, dy: number, colour: string, key: string) => {
    run.tiles.forEach((tile, i) => {
      if (tile.gap) return;
      const x = (i % run.gridSize) + dx - minX;
      const y = Math.floor(i / run.gridSize) + dy - minY;
      cells.push(
        <View
          key={`${key}${i}`}
          style={{ position: 'absolute', left: x * cell, top: y * cell, width: cell - 1, height: cell - 1, backgroundColor: colour }}
        />
      );
    });
  };
  draw(host, 0, 0, '#6F8FB3', 'h');
  draw(guest, at.x, at.y, holds ? '#7BE0A1' : '#E63946', 'g');
  const side = span * cell;
  return (
    <View style={{ height: side * 1.45, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
      <View style={{ width: side, height: side, transform: [{ rotate: '45deg' }] }}>{cells}</View>
    </View>
  );
}

export function WorldSheet({ visible, onClose, def, world, view, viewing, act }: Props) {
  const held = Object.keys(world.islands);
  const nameOf = (id: string) => islandName(def, id);
  // Coin is not cargo: it is one purse, wherever you are.
  const goods = def.defs.goods.filter(g => !g.money);

  const [shipId, setShipId] = useState<number | null>(null);
  const [sector, setSector] = useState(def.sectors[0] ?? '');
  const [range, setRange] = useState(1);
  const [from, setFrom] = useState(def.home.id);
  const [to, setTo] = useState('');
  const [good, setGood] = useState(goods[0]?.id ?? '');
  const [back, setBack] = useState<string | null>(null);
  const [sailId, setSailId] = useState<string | null>(null);
  const [side, setSide] = useState<Side>('east');
  const [offset, setOffset] = useState(0);

  const hostRun = world.islands[def.home.id];
  const colonies = held.filter(id => id !== def.home.id);
  const sailing = world.sailing ?? null;

  const ship: Ship | undefined = world.ships.find(s => s.id === shipId) ?? world.ships.find(s => s.task.kind === 'idle');
  const homeRun = ship ? world.islands[ship.home] : undefined;
  const dockIsland = view.docks.includes(viewing) ? viewing : view.docks[0];
  const dockRun = dockIsland ? world.islands[dockIsland] : undefined;

  const describe = (s: Ship): string => {
    const t = s.task;
    if (t.kind === 'idle') return `Idle at ${nameOf(s.home)}`;
    if (t.kind === 'scout') return `Scouting ${t.sector}, back in ${formatDuration(t.returnsAt - world.time)}`;
    if (t.kind === 'building') return `Being built at ${nameOf(s.home)}, ready in ${formatDuration(t.readyAt - world.time)}`;
    if (t.kind === 'landing') return `Carrying a landing party to ${nameOf(t.islandId)}, ${formatDuration(t.arrivesAt - world.time)}`;
    const what = `${GOOD_ICON[t.good] ?? t.good}${t.returnGood ? ` ⇄ ${GOOD_ICON[t.returnGood] ?? t.returnGood}` : ''}`;
    if (t.leg === 'loading') return `${nameOf(t.from)} → ${nameOf(t.to)} ${what}: waiting for cargo`;
    const where = t.leg === 'out' ? nameOf(t.to) : nameOf(t.from);
    return `${nameOf(t.from)} → ${nameOf(t.to)} ${what}: ${t.cargo} aboard, ${formatDuration(t.arrivesAt - world.time)} to ${where}`;
  };

  const supplies = scoutCost(def, range);
  const routeOk = from !== to && held.includes(from) && held.includes(to);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.title}>The World</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12}>
            <Text style={styles.close}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Your people: the scoreboard */}
          {view.seasons ? (
            <>
              <Text style={styles.section}>Seasons</Text>
              <Text style={styles.note}>
                Each part of the sky is in a different season, and they all move on in {formatDuration(Math.ceil(view.seasons.turnsIn / 60) * 60)}. An island
                has the season of where it is. Home can be sailed to another part.
              </Text>
              {view.seasons.regions.map(region => {
                const look = SEASON_LOOK[region.season.id];
                const there = Object.keys(view.seasons!.islands).filter(id => view.seasons!.islands[id]!.sector === region.sector);
                const bound = view.seasons!.voyage?.to === region.sector;
                return (
                  <View key={region.sector} style={styles.card}>
                    <Text style={styles.cardTitle}>
                      {look?.icon ?? ''} {cap(region.sector)}: {region.season.name}
                      {region.home ? ' · home is here' : ''}
                    </Text>
                    <Text style={styles.note}>{seasonEffects(region.season.output)}</Text>
                    <Text style={styles.note}>
                      Next: {SEASON_LOOK[region.next.id]?.icon ?? ''} {region.next.name} ({seasonEffects(region.next.output)})
                    </Text>
                    {there.length > 0 ? <Text style={styles.note}>Here: {there.map(nameOf).join(', ')}</Text> : null}
                    {bound ? (
                      <Text style={styles.note}>Home arrives in {formatDuration(view.seasons!.voyage!.secondsLeft)}.</Text>
                    ) : !region.home ? (
                      <Button
                        quiet
                        label={`Sail home here · ${formatGoods(view.seasons!.voyageCost)} · ${formatDuration(view.seasons!.voyageSeconds)}`}
                        disabled={view.seasons!.voyage !== null}
                        onPress={() => act({ type: 'voyage', sector: region.sector })}
                      />
                    ) : null}
                  </View>
                );
              })}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  Home's sails: {view.seasons.sails} of {view.seasons.sailsMax}
                </Text>
                {view.seasons.nextSails ? (
                  <>
                    <Text style={styles.note}>
                      Better sails would make the voyage {formatDuration(view.seasons.nextSails.seconds)} where it is {formatDuration(view.seasons.voyageSeconds)}.
                    </Text>
                    <Button quiet label={`Fit better sails · ${formatGoods(view.seasons.nextSails.cost)}`} onPress={() => act({ type: 'upgradeSails' })} />
                  </>
                ) : (
                  <Text style={styles.note}>The best sails there are.</Text>
                )}
              </View>
            </>
          ) : null}
          <Text style={styles.section}>Your people</Text>
          {view.people.map(p => (
            <Text key={p.tier} style={styles.line}>
              👥 {p.name}: {p.count} of room for {p.capacity}
              {p.count > 0 ? (p.supplied ? '  · everything they need' : '  · going short') : ''}
            </Text>
          ))}
          <Text style={styles.note}>Needs, homes and milestones are on the People screen (👥, top right of the map).</Text>

          {/* Renown */}
          <Text style={styles.section}>Renown: {view.renown}</Text>
          <Text style={styles.note}>
            Earned by serving passing ships ({def.rules.renownPerDeal} each) and bringing islands home ({def.rules.renownPerJoin}
            each). What it buys is kept for good.
          </Text>
          {view.perks.map(perk => {
            const effect =
              perk.nextValue === null
                ? ''
                : perk.kind === 'crew'
                  ? `another clearing crew at ${nameOf(def.home.id)}`
                  : perk.kind === 'shipCapacity'
                    ? `ships carry ×${perk.nextValue}`
                    : perk.kind === 'shipTime'
                      ? `trips take ×${perk.nextValue} as long`
                      : perk.kind === 'traderProfit'
                        ? `passing ships pay +${Math.round(perk.nextValue * 100)}% more`
                        : `${perk.nextValue} more passing ${perk.nextValue === 1 ? 'ship' : 'ships'} can wait`;
            return (
              <View key={perk.id} style={styles.milestone}>
                <Text style={[styles.note, styles.perk]}>
                  {perk.name} {'●'.repeat(perk.level)}
                  {'○'.repeat(perk.levels - perk.level)}
                  {effect ? `  ·  next: ${effect}` : '  ·  as good as it gets'}
                </Text>
                {perk.nextCost !== null ? (
                  <Button
                    label={`${perk.nextCost} Renown`}
                    disabled={view.renown < perk.nextCost}
                    onPress={() => act({ type: 'buyPerk', perkId: perk.id })}
                  />
                ) : null}
              </View>
            );
          })}

          {/* Passing ships */}
          <Text style={styles.section}>Passing ships</Text>
          {view.traders.length === 0 ? (
            <Text style={styles.note}>
              {def.rules.traderIntervalSeconds > 0
                ? `Nobody waiting. The next is due in ${formatDuration(Math.max(0, world.nextTraderAt - world.time))}.`
                : 'Nobody passes this way.'}
            </Text>
          ) : (
            <Text style={styles.note}>
              Traders passing {nameOf(def.home.id)}. They take what you have plenty of and pay more than it is worth in
              something you are short of. Deliveries come from {nameOf(def.home.id)}’s stock, a part at a time if you like.
            </Text>
          )}
          {view.traders.map(t => {
            const name = def.defs.goods.find(g => g.id === t.good)?.name ?? t.good;
            return (
              <View key={t.id} style={styles.sighting}>
                <Text style={styles.line}>
                  ⛵ Wants {GOOD_ICON[t.good] ?? ''} {t.amount} {name}
                  {t.delivered > 0 ? ` (${t.delivered} given)` : ''}
                </Text>
                <Text style={styles.note}>
                  Pays {formatGoods(t.pays)} · leaves in {formatDuration(t.leavesAt - world.time)}
                </Text>
                <View style={styles.row}>
                  <Button
                    label={t.canGive >= t.amount - t.delivered ? 'Deliver and be paid' : t.canGive > 0 ? `Give ${t.canGive} now` : `No ${name} at home`}
                    disabled={t.canGive <= 0}
                    onPress={() => act({ type: 'supply', traderId: t.id })}
                  />
                  <Text style={styles.cost}> </Text>
                  <Button quiet label="Send away" onPress={() => act({ type: 'dismiss', traderId: t.id })} />
                </View>
              </View>
            );
          })}

          {/* Ships */}
          <Text style={styles.section}>Ships</Text>
          {world.ships.length === 0 ? (
            <Text style={styles.note}>
              {view.docks.length === 0
                ? 'No ships. Build a Skydock on an island, then build a ship here.'
                : 'No ships yet.'}
            </Text>
          ) : null}
          {world.ships.map(s => (
            <TouchableOpacity key={s.id} onPress={() => setShipId(s.id)} style={[styles.ship, ship?.id === s.id && styles.shipOn]}>
              <Text style={styles.line}>⛵ Ship {s.id}</Text>
              <Text style={styles.note}>{describe(s)}</Text>
            </TouchableOpacity>
          ))}
          {dockIsland && dockRun ? (
            <View style={styles.row}>
              <Button
                label={`Build a ship at ${nameOf(dockIsland)}`}
                disabled={!canAfford(dockRun.goods, view.shipPrice)}
                onPress={() => act({ type: 'buildShip', islandId: dockIsland })}
              />
              <Text style={styles.cost}>{formatGoods(view.shipPrice)}</Text>
            </View>
          ) : null}

          {/* Bring an island home */}
          {colonies.length > 0 && hostRun ? (
            <>
              <Text style={styles.section}>Bring an island home</Text>
              <Text style={styles.note}>
                Rig an island with sails and it will cross the sky and join {nameOf(def.home.id)} for good: one piece of
                land, one store, one workforce, and no more ships between the two. Where you set it is permanent.
              </Text>
              {colonies.map(id => {
                const guest = world.islands[id]!;
                const price = sailCost(def, id);
                if (sailing?.islandId === id) {
                  return (
                    <View key={id} style={styles.sighting}>
                      <Text style={styles.line}>⛵ {nameOf(id)} is under sail</Text>
                      <Text style={styles.note}>
                        It arrives in {formatDuration(sailing.arrivesAt - world.time)} and keeps working on the way.
                      </Text>
                    </View>
                  );
                }
                if (guest.keelRiggedAt === null) {
                  return (
                    <View key={id} style={styles.sighting}>
                      <Text style={styles.line}>🏝 {nameOf(id)}</Text>
                      <Text style={styles.note}>Its Keelstone has to be rigged before it can be steered.</Text>
                    </View>
                  );
                }
                if (sailId !== id) {
                  return (
                    <View key={id} style={styles.sighting}>
                      <Text style={styles.line}>🏝 {nameOf(id)}</Text>
                      <View style={styles.row}>
                        <Button
                          quiet
                          label="Plan where it goes"
                          disabled={sailing !== null}
                          onPress={() => {
                            setSailId(id);
                            setOffset(0);
                          }}
                        />
                        <Text style={styles.cost}>
                          {sailing !== null ? 'Another island is already under sail' : `Sails: ${formatGoods(price)}`}
                        </Text>
                      </View>
                    </View>
                  );
                }
                const range = berthOffsets(hostRun, guest, side);
                const slide = Math.min(range.max, Math.max(range.min, offset));
                const at = berth(hostRun, guest, side, slide);
                const holds = berthHolds(hostRun, guest, at);
                const affordable = canAfford(guest.goods, price);
                return (
                  <View key={id} style={styles.sighting}>
                    <Text style={styles.line}>🏝 {nameOf(id)}: where should it join?</Text>
                    <View style={styles.chips}>
                      {SIDE_LABEL.map(s => (
                        <Chip
                          key={s.side}
                          label={s.label}
                          on={side === s.side}
                          onPress={() => {
                            setSide(s.side);
                            setOffset(0);
                          }}
                        />
                      ))}
                    </View>
                    <BerthPreview host={hostRun} guest={guest} at={at} holds={holds} />
                    <View style={styles.row}>
                      <Button quiet label="◀ Slide" disabled={slide <= range.min} onPress={() => setOffset(slide - 1)} />
                      <Text style={styles.cost}> </Text>
                      <Button quiet label="Slide ▶" disabled={slide >= range.max} onPress={() => setOffset(slide + 1)} />
                    </View>
                    <Text style={styles.note}>
                      {holds
                        ? `Blue is ${nameOf(def.home.id)}, green is ${nameOf(id)}. They would share ${seamLength(hostRun, guest, at)} tile edges: buildings either side of the join count as neighbours.`
                        : 'It has to touch the edge of home there.'}
                    </Text>
                    <View style={styles.row}>
                      <Button
                        label="Raise the sails"
                        disabled={!holds || !affordable}
                        onPress={() => {
                          act({ type: 'sail', islandId: id, side, offset: slide });
                          setSailId(null);
                        }}
                      />
                      <Text style={styles.cost}>
                        {formatGoods(price)} from {nameOf(id)}
                        {affordable ? '' : ' (not enough there yet)'} · {formatDuration(sailSeconds(def, id))}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </>
          ) : null}

          {ship && ship.task.kind === 'route' ? (
            <View style={styles.row}>
              <Button quiet label={`Recall ship ${ship.id}`} onPress={() => act({ type: 'recall', shipId: ship.id })} />
            </View>
          ) : null}

          {ship && ship.task.kind === 'idle' && homeRun ? (
            <>
              {/* Scout */}
              <Text style={styles.section}>Scout with ship {ship.id}</Text>
              <Text style={styles.note}>
                The sky is unknown. Pick a direction and how far to look. A scout finds the nearest island within reach,
                but only sees its ground clearly if it turns back right where the island lies.
              </Text>
              <View style={styles.chips}>
                {def.sectors.map(s => (
                  <Chip key={s} label={cap(s)} on={sector === s} onPress={() => setSector(s)} />
                ))}
              </View>
              <View style={styles.chips}>
                {Array.from({ length: view.scoutReach }, (_, i) => i + 1).map(r => (
                  <Chip
                    key={r}
                    label={r === 1 ? 'Near' : r === 2 ? 'Further' : r === 3 ? 'Far' : 'Beyond'}
                    on={range === r}
                    onPress={() => setRange(r)}
                  />
                ))}
              </View>
              {view.endless ? (
                <Text style={styles.note}>
                  Everything on the charts has been found. A scout sent as far as it can go will always find somewhere
                  nobody has charted, each further and harder than the last.
                </Text>
              ) : null}
              {view.scoutReach <= def.rules.maxScoutRange ? (
                <Text style={styles.note}>A Shipyard would let scouts look further than Far.</Text>
              ) : null}
              <View style={styles.row}>
                <Button
                  label="Send scout"
                  disabled={!canAfford(homeRun.goods, supplies)}
                  onPress={() => act({ type: 'scout', shipId: ship.id, sector, range })}
                />
                <Text style={styles.cost}>
                  {formatGoods(supplies)} · {formatDuration(scoutSeconds(def, world, ship.home, range))}
                </Text>
              </View>

              {/* Land */}
              {view.sightings.length > 0 ? <Text style={styles.section}>Land on a sighted island</Text> : null}
              {view.sightings.map(s => (
                <View key={s.islandId} style={styles.sighting}>
                  <Text style={styles.line}>
                    🏝 {s.name} · {cap(s.sector)}, {s.distance === 1 ? 'near' : s.distance === 2 ? 'further out' : s.distance === 3 ? 'far' : 'beyond'}
                  </Text>
                  {s.surveyed ? (
                    <Text style={styles.note}>
                      Ground: {s.nodes.map(n => NODE_NAME[n as keyof typeof NODE_NAME] ?? n).join(', ') || 'nothing special'}.
                      Almost all of it is blocked.
                    </Text>
                  ) : (
                    <Text style={styles.note}>
                      Seen from a long way off: nobody could tell what its ground is good for. Send a scout {cap(s.sector)},{' '}
                      {s.distance === 1 ? 'Near' : s.distance === 2 ? 'Further' : s.distance === 3 ? 'Far' : 'Beyond'}, for a
                      closer look, or land and find out.
                    </Text>
                  )}
                  <View style={styles.row}>
                    <Button
                      label="Send a landing party"
                      disabled={!canAfford(homeRun.goods, s.landingKit)}
                      onPress={() => act({ type: 'land', shipId: ship.id, islandId: s.islandId })}
                    />
                    <Text style={styles.cost}>{formatGoods(s.landingKit)}</Text>
                  </View>
                </View>
              ))}

              {/* Route */}
              {held.length > 1 ? (
                <>
                  <Text style={styles.section}>Set a route for ship {ship.id}</Text>
                  <Text style={styles.note}>From</Text>
                  <View style={styles.chips}>
                    {held.map(id => (
                      <Chip key={id} label={nameOf(id)} on={from === id} onPress={() => setFrom(id)} />
                    ))}
                  </View>
                  <Text style={styles.note}>To</Text>
                  <View style={styles.chips}>
                    {held.map(id => (
                      <Chip key={id} label={nameOf(id)} on={to === id} onPress={() => setTo(id)} />
                    ))}
                  </View>
                  <Text style={styles.note}>Carry</Text>
                  <View style={styles.chips}>
                    {goods.map(g => (
                      <Chip key={g.id} label={`${GOOD_ICON[g.id] ?? ''} ${g.name}`} on={good === g.id} onPress={() => setGood(g.id)} />
                    ))}
                  </View>
                  <Text style={styles.note}>Bring back</Text>
                  <View style={styles.chips}>
                    <Chip label="Nothing" on={back === null} onPress={() => setBack(null)} />
                    {goods.map(g => (
                      <Chip key={g.id} label={`${GOOD_ICON[g.id] ?? ''} ${g.name}`} on={back === g.id} onPress={() => setBack(g.id)} />
                    ))}
                  </View>
                  <View style={styles.row}>
                    <Button
                      label="Start route"
                      disabled={!routeOk}
                      onPress={() =>
                        act({ type: 'setRoute', shipId: ship.id, from, to, good, ...(back ? { returnGood: back } : {}) })
                      }
                    />
                    <Text style={styles.cost}>
                      {routeOk
                        ? `${view.shipCapacity} a trip · ${formatDuration(travelSeconds(def, world, from, to))} each way`
                        : 'Pick two different islands'}
                    </Text>
                  </View>
                </>
              ) : null}
            </>
          ) : null}

          {/* Last scout report */}
          {world.lastScout ? (
            <Text style={styles.note}>
              Last scout ({world.lastScout.sector}):{' '}
              {world.lastScout.found
                ? `found ${nameOf(world.lastScout.found)}${world.lastScout.clear === false ? ', from too far off to see its ground' : ''}.`
                : 'found nothing that far out.'}
            </Text>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#152232', paddingTop: 44 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '700' },
  close: { color: '#C8D5E2', fontSize: 22 },
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },
  section: { color: '#FFD166', fontSize: 15, fontWeight: '700', marginTop: 18, marginBottom: 4 },
  line: { color: '#FFFFFF', fontSize: 15, marginTop: 2 },
  note: { color: '#9FB2C6', fontSize: 13, marginTop: 3 },
  card: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 10, padding: 10, marginTop: 8 },
  cardTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  reached: { color: '#7BE0A1' },
  milestones: { marginTop: 4 },
  milestone: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 30, marginTop: 4 },
  perk: { flex: 1, marginRight: 8 },
  ship: { padding: 8, borderRadius: 8, marginTop: 6, backgroundColor: '#1D2D40' },
  shipOn: { borderWidth: 1, borderColor: '#3A86FF' },
  sighting: { padding: 8, borderRadius: 8, marginTop: 6, backgroundColor: '#1D2D40' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#22344A', marginRight: 6, marginBottom: 6 },
  chipOn: { backgroundColor: '#3A86FF' },
  chipText: { color: '#FFFFFF', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 8 },
  cost: { color: '#C8D5E2', fontSize: 13, marginLeft: 10, flexShrink: 1 },
  button: { backgroundColor: '#3A86FF', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8 },
  buttonQuiet: { backgroundColor: '#3B4B5E' },
  buttonDisabled: { backgroundColor: '#2B3B4E' },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  buttonTextDisabled: { color: '#7C8EA1' },
});
