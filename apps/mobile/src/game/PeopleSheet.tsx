/**
 * The People screen: who lives in your sky, what each kind of citizen needs
 * and whether they are getting it, where they live, what they work at, and
 * what it takes to raise the next kind. This is the scoreboard the rest of the
 * game exists to move.
 */

import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { landCount, type World, type WorldAction, type WorldDef, type WorldView } from '@skybound/sim';
import { GOOD_ICON, formatGoods } from './look';

interface Props {
  visible: boolean;
  onClose: () => void;
  def: WorldDef;
  world: World;
  view: WorldView;
  act: (action: WorldAction) => void;
  /** Jump to an island and close. */
  goTo: (islandId: string) => void;
}

export function PeopleSheet({ visible, onClose, def, world, view, act, goTo }: Props) {
  const { tiers } = def.defs.rules;
  const nameOf = (id: string) => (id === def.home.id ? def.home.name : def.sky.find(s => s.island.id === id)?.island.name ?? id);
  const goodName = (id: string) => def.defs.goods.find(g => g.id === id)?.name ?? id;
  const icon = (id: string) => GOOD_ICON[id] ?? '';
  const held = Object.keys(world.islands);
  const total = view.people.reduce((sum, p) => sum + p.count, 0);
  const homeLand = world.islands[def.home.id] ? landCount(world.islands[def.home.id]!) : 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Your people</Text>
            <Text style={styles.note}>
              {total} living across {held.length} {held.length === 1 ? 'island' : 'islands'}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={12}>
            <Text style={styles.close}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          {tiers.map((tier, index) => {
            const people = view.people[index];
            const before = tiers[index - 1];
            const present = (people?.count ?? 0) > 0 || (people?.capacity ?? 0) > 0;
            const homes = held
              .map(id => ({ id, tier: view.islands[id]?.tiers[index] }))
              .filter(h => h.tier && (h.tier.count > 0 || h.tier.capacity > 0));
            const workplaces = Object.values(def.defs.buildings)
              .filter(b => b.kind !== 'dwelling' && (b.workforceTier ?? 0) === index)
              .map(b => b.name);
            const milestones = view.milestones.filter(m => m.tier === index);
            const upcoming = milestones.find(m => !m.reached);

            return (
              <View key={tier.id} style={[styles.card, !present && styles.cardFaint]}>
                <View style={styles.cardHead}>
                  <Text style={styles.tierName}>{tier.name}</Text>
                  <Text style={styles.tierCount}>
                    {people?.count ?? 0}
                    <Text style={styles.tierRoom}> of room for {people?.capacity ?? 0}</Text>
                  </Text>
                </View>
                {upcoming && present ? (
                  <View style={styles.bar}>
                    <View
                      style={[styles.barFill, { width: `${Math.min(100, ((people?.count ?? 0) / upcoming.count) * 100)}%` }]}
                    />
                  </View>
                ) : null}
                {upcoming && present ? (
                  <Text style={styles.note}>
                    Next milestone at {upcoming.count}
                    {upcoming.reward.goods ? `: ${formatGoods(upcoming.reward.goods)}` : ''}
                    {upcoming.reward.crews ? `: ⛏ +${upcoming.reward.crews} crew` : ''}
                  </Text>
                ) : null}

                {/* How to get them, when there are none */}
                {!present && before ? (
                  <>
                    <Text style={styles.label}>How to raise them</Text>
                    <Text style={styles.body}>
                      Tap a Roost of {before.name} whose needs are all met and promote it. Costs {formatGoods(tier.promotionCost)}.
                    </Text>
                    {tier.minLand ? (
                      <Text style={[styles.body, homeLand < tier.minLand && styles.short]}>
                        They only settle on an island of {tier.minLand} tiles of land or more. {def.home.name} has {homeLand}
                        {homeLand < tier.minLand ? ': bring another island home.' : '.'}
                      </Text>
                    ) : null}
                  </>
                ) : null}

                {/* Needs */}
                <Text style={styles.label}>They need</Text>
                {tier.needs.map(need => {
                  const active = homes.filter(h => (h.tier?.count ?? 0) >= (need.from ?? 0) && (h.tier?.count ?? 0) > 0);
                  const shortOn = active.filter(h => h.tier?.unmet.includes(need.good)).map(h => nameOf(h.id));
                  const asked = active.length > 0;
                  const state = !asked ? '' : shortOn.length === 0 ? '✓ supplied' : `short on ${shortOn.join(', ')}`;
                  return (
                    <View key={need.good} style={styles.needRow}>
                      <Text style={styles.body}>
                        {icon(need.good)} {goodName(need.good)}
                        <Text style={styles.faint}>
                          {'  '}
                          {need.perMinute} a minute each
                          {need.from ? `, once ${need.from} live on one island` : ''}
                        </Text>
                      </Text>
                      <Text style={[styles.state, shortOn.length > 0 ? styles.short : styles.good]}>{state}</Text>
                    </View>
                  );
                })}

                {/* Where they live */}
                {homes.length > 0 ? <Text style={styles.label}>Where they live</Text> : null}
                {homes.map(h => {
                  const t = h.tier!;
                  const content = Math.round(t.satisfaction * 100);
                  return (
                    <TouchableOpacity key={h.id} style={styles.homeRow} onPress={() => goTo(h.id)}>
                      <View style={styles.homeText}>
                        <Text style={styles.body}>
                          🏝 {nameOf(h.id)}: {t.count} of {t.capacity}
                        </Text>
                        <Text style={[styles.faint, t.unmet.length > 0 && styles.short]}>
                          {t.unmet.length > 0
                            ? `Going without ${t.unmet.map(goodName).join(' and ')}: needs ${content}% met`
                            : t.count < t.capacity
                              ? 'Everything they need. More are arriving.'
                              : 'Everything they need. Roosts are full.'}
                        </Text>
                        {t.demand > 0 ? (
                          <Text style={[styles.faint, t.supply < t.demand && styles.short]}>
                            🛠 {t.supply} workers for {t.demand} places
                          </Text>
                        ) : null}
                      </View>
                      <Text style={styles.go}>Go ›</Text>
                    </TouchableOpacity>
                  );
                })}

                {/* What they do */}
                {workplaces.length > 0 ? (
                  <>
                    <Text style={styles.label}>They work in</Text>
                    <Text style={styles.body}>{workplaces.join(', ')}</Text>
                  </>
                ) : null}

                {/* Milestones */}
                {milestones.length > 0 ? <Text style={styles.label}>Milestones</Text> : null}
                {milestones.map(m => {
                  const prize = [
                    m.reward.goods ? formatGoods(m.reward.goods) : '',
                    m.reward.crews ? `⛏ +${m.reward.crews} crew at ${def.home.name}` : '',
                  ]
                    .filter(Boolean)
                    .join('  ');
                  return (
                    <View key={m.id} style={styles.needRow}>
                      <Text style={[styles.body, m.claimed && styles.faint]}>
                        {m.claimed ? '✓' : m.reached ? '★' : '○'} {m.count} {tier.name}
                        {prize ? `  ·  ${prize}` : ''}
                      </Text>
                      {m.reached && !m.claimed ? (
                        <TouchableOpacity style={styles.claim} onPress={() => act({ type: 'claim', milestoneId: m.id })}>
                          <Text style={styles.claimText}>Claim</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#152232', paddingTop: 44 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 16, paddingBottom: 8 },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '700' },
  close: { color: '#C8D5E2', fontSize: 22 },
  scroll: { paddingHorizontal: 12, paddingBottom: 40 },
  card: { backgroundColor: '#1D2D40', borderRadius: 12, padding: 12, marginTop: 10 },
  cardFaint: { opacity: 0.8 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  tierName: { color: '#FFD166', fontSize: 18, fontWeight: '700' },
  tierCount: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  tierRoom: { color: '#9FB2C6', fontSize: 13, fontWeight: '400' },
  bar: { height: 6, borderRadius: 3, backgroundColor: '#2B3B4E', marginTop: 8, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: '#7BE0A1' },
  label: { color: '#9FB2C6', fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 2, textTransform: 'uppercase' },
  body: { color: '#FFFFFF', fontSize: 14, marginTop: 2, flexShrink: 1 },
  note: { color: '#9FB2C6', fontSize: 13, marginTop: 4 },
  faint: { color: '#9FB2C6', fontSize: 12 },
  short: { color: '#FF8A80' },
  good: { color: '#7BE0A1' },
  needRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 26 },
  state: { fontSize: 12, marginLeft: 8, flexShrink: 0, maxWidth: '45%', textAlign: 'right' },
  homeRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#22344A', borderRadius: 8, padding: 8, marginTop: 6 },
  homeText: { flex: 1 },
  go: { color: '#8FC1FF', fontSize: 13, fontWeight: '700', marginLeft: 8 },
  claim: { backgroundColor: '#3A86FF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, marginLeft: 8 },
  claimText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
