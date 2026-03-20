import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useGameStore } from '../../stores';
import { colors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';
import { ResourceType, Merchant, MerchantDeal } from '../../types';
import {
  BASE_EXCHANGE_RATES,
  RESOURCE_INFO,
  getFluctuatedRate,
  formatRate,
} from '../../config/trading';

type TabType = 'merchant' | 'exchange';

export const TradingPanel: React.FC = () => {
  const [showModal, setShowModal] = useState(false);
  const [selectedTab, setSelectedTab] = useState<TabType>('merchant');
  const [merchantTimer, setMerchantTimer] = useState('');
  const [selectedFrom, setSelectedFrom] = useState<ResourceType>('cloudWisps');
  const [selectedTo, setSelectedTo] = useState<ResourceType>('freshWater');
  const [tradeAmount, setTradeAmount] = useState(10);

  const trading = useGameStore(state => state.trading);
  const resources = useGameStore(state => state.resources);
  const hasTradingPost = useGameStore(state => state.hasTradingPost);
  const executeTrade = useGameStore(state => state.executeTrade);
  const executeMerchantDeal = useGameStore(state => state.executeMerchantDeal);
  const getCurrentMerchant = useGameStore(state => state.getCurrentMerchant);

  const merchant = getCurrentMerchant();
  const hasTrading = hasTradingPost();

  // Update merchant timer
  useEffect(() => {
    const updateTimer = () => {
      if (merchant) {
        const remaining = Math.max(0, merchant.expiresAt - Date.now());
        const minutes = Math.floor(remaining / 60000);
        const seconds = Math.floor((remaining % 60000) / 1000);
        setMerchantTimer(`${minutes}:${seconds.toString().padStart(2, '0')}`);
      } else {
        setMerchantTimer('');
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [merchant]);

  const handleMerchantDeal = (dealId: string) => {
    executeMerchantDeal(dealId);
  };

  const handleDirectTrade = () => {
    if (selectedFrom !== selectedTo) {
      executeTrade(selectedFrom, selectedTo, tradeAmount);
    }
  };

  const getFluctuatedExchangeRate = (from: ResourceType, to: ResourceType): number | null => {
    const baseRate = BASE_EXCHANGE_RATES.find(r => r.from === from && r.to === to);
    if (!baseRate) return null;
    return getFluctuatedRate(
      baseRate.rate,
      trading.rateFluctuation[from],
      trading.rateFluctuation[to]
    );
  };

  const renderMerchantDeal = (deal: MerchantDeal) => {
    const fromInfo = RESOURCE_INFO[deal.from];
    const toInfo = RESOURCE_INFO[deal.to];
    const canAfford = resources[deal.from] >= deal.fromAmount;
    const tradesLeft = deal.maxTrades - deal.tradesUsed;
    const isAvailable = tradesLeft > 0 && canAfford;

    return (
      <View
        key={deal.id}
        style={[
          styles.dealItem,
          tradesLeft === 0 && styles.dealSoldOut,
        ]}
      >
        <View style={styles.dealInfo}>
          <View style={styles.dealResources}>
            <Text style={styles.dealResourceText}>
              {fromInfo.icon} {deal.fromAmount} {fromInfo.name}
            </Text>
            <Text style={styles.dealArrow}>{'\u2192'}</Text>
            <Text style={styles.dealResourceText}>
              {toInfo.icon} {deal.toAmount} {toInfo.name}
            </Text>
          </View>
          <Text style={styles.dealTrades}>
            {tradesLeft}/{deal.maxTrades} trades left
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.dealButton,
            !isAvailable && styles.dealButtonDisabled,
          ]}
          onPress={() => handleMerchantDeal(deal.id)}
          disabled={!isAvailable}
        >
          <Text style={[
            styles.dealButtonText,
            !isAvailable && styles.dealButtonTextDisabled,
          ]}>
            {tradesLeft === 0 ? 'Sold Out' : canAfford ? 'Trade' : 'Need More'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const resourceTypes: ResourceType[] = [
    'cloudWisps', 'freshWater', 'skyOre', 'metalIngots',
    'cloudCotton', 'cloth', 'skyBerries'
  ];

  const currentRate = getFluctuatedExchangeRate(selectedFrom, selectedTo);
  const expectedOutput = currentRate ? Math.floor(tradeAmount * currentRate) : 0;

  // If no trading post, don't render anything
  if (!hasTrading) {
    return null;
  }

  return (
    <>
      {/* Trading button in header */}
      <TouchableOpacity
        style={[styles.headerButton, merchant && styles.headerButtonActive]}
        onPress={() => setShowModal(true)}
      >
        <Text style={styles.headerIcon}>{'\uD83C\uDFEA'}</Text>
        {merchant ? (
          <View style={styles.merchantBadge}>
            <Text style={styles.merchantIcon}>{merchant.icon}</Text>
            <Text style={styles.merchantTimer}>{merchantTimer}</Text>
          </View>
        ) : (
          <Text style={styles.headerText}>Trade</Text>
        )}
      </TouchableOpacity>

      {/* Trading modal */}
      <Modal visible={showModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{'\uD83C\uDFEA'} Trading Post</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Text style={styles.closeButton}>{'\u2715'}</Text>
              </TouchableOpacity>
            </View>

            {/* Tab selector */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tab, selectedTab === 'merchant' && styles.tabActive]}
                onPress={() => setSelectedTab('merchant')}
              >
                <Text style={[styles.tabText, selectedTab === 'merchant' && styles.tabTextActive]}>
                  Merchant
                </Text>
                {merchant && (
                  <Text style={styles.tabSubtext}>{merchant.icon} Visiting!</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tab, selectedTab === 'exchange' && styles.tabActive]}
                onPress={() => setSelectedTab('exchange')}
              >
                <Text style={[styles.tabText, selectedTab === 'exchange' && styles.tabTextActive]}>
                  Exchange
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.contentArea}>
              {selectedTab === 'merchant' ? (
                merchant ? (
                  <View>
                    <View style={styles.merchantHeader}>
                      <Text style={styles.merchantName}>
                        {merchant.icon} {merchant.name}
                      </Text>
                      <Text style={styles.merchantDesc}>{merchant.description}</Text>
                      <Text style={styles.merchantLeaving}>
                        Leaving in {merchantTimer}
                      </Text>
                    </View>

                    <View style={styles.dealsList}>
                      {merchant.deals.map(deal => renderMerchantDeal(deal))}
                    </View>
                  </View>
                ) : (
                  <View style={styles.noMerchant}>
                    <Text style={styles.noMerchantIcon}>{'\uD83C\uDFEA'}</Text>
                    <Text style={styles.noMerchantText}>
                      No merchant visiting right now.
                    </Text>
                    <Text style={styles.noMerchantHint}>
                      Merchants arrive periodically with special deals!
                    </Text>
                  </View>
                )
              ) : (
                <View style={styles.exchangeSection}>
                  <Text style={styles.exchangeTitle}>Direct Exchange</Text>
                  <Text style={styles.exchangeHint}>
                    Exchange resources at market rates (with fluctuations)
                  </Text>

                  {/* From resource selector */}
                  <View style={styles.selectorSection}>
                    <Text style={styles.selectorLabel}>From:</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={styles.resourceSelector}>
                        {resourceTypes.map(type => (
                          <TouchableOpacity
                            key={type}
                            style={[
                              styles.resourceOption,
                              selectedFrom === type && styles.resourceOptionSelected,
                            ]}
                            onPress={() => setSelectedFrom(type)}
                          >
                            <Text style={styles.resourceOptionIcon}>
                              {RESOURCE_INFO[type].icon}
                            </Text>
                            <Text style={[
                              styles.resourceOptionText,
                              selectedFrom === type && styles.resourceOptionTextSelected,
                            ]}>
                              {Math.floor(resources[type])}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>
                  </View>

                  {/* To resource selector */}
                  <View style={styles.selectorSection}>
                    <Text style={styles.selectorLabel}>To:</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={styles.resourceSelector}>
                        {resourceTypes.filter(t => t !== selectedFrom).map(type => (
                          <TouchableOpacity
                            key={type}
                            style={[
                              styles.resourceOption,
                              selectedTo === type && styles.resourceOptionSelected,
                            ]}
                            onPress={() => setSelectedTo(type)}
                          >
                            <Text style={styles.resourceOptionIcon}>
                              {RESOURCE_INFO[type].icon}
                            </Text>
                            <Text style={[
                              styles.resourceOptionText,
                              selectedTo === type && styles.resourceOptionTextSelected,
                            ]}>
                              {RESOURCE_INFO[type].name}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>
                  </View>

                  {/* Amount selector */}
                  <View style={styles.amountSection}>
                    <Text style={styles.selectorLabel}>Amount:</Text>
                    <View style={styles.amountButtons}>
                      {[10, 25, 50, 100].map(amount => (
                        <TouchableOpacity
                          key={amount}
                          style={[
                            styles.amountButton,
                            tradeAmount === amount && styles.amountButtonSelected,
                          ]}
                          onPress={() => setTradeAmount(amount)}
                        >
                          <Text style={[
                            styles.amountButtonText,
                            tradeAmount === amount && styles.amountButtonTextSelected,
                          ]}>
                            {amount}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  {/* Trade preview */}
                  {currentRate !== null ? (
                    <View style={styles.tradePreview}>
                      <Text style={styles.previewText}>
                        {RESOURCE_INFO[selectedFrom].icon} {tradeAmount}{' '}
                        {'\u2192'}{' '}
                        {RESOURCE_INFO[selectedTo].icon} {expectedOutput}
                      </Text>
                      <Text style={styles.rateText}>
                        Rate: 1:{formatRate(currentRate)}
                        {currentRate > BASE_EXCHANGE_RATES.find(r => r.from === selectedFrom && r.to === selectedTo)?.baseRate! ?
                          ' \u2191' : currentRate < BASE_EXCHANGE_RATES.find(r => r.from === selectedFrom && r.to === selectedTo)?.baseRate! ?
                          ' \u2193' : ''}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.tradePreview}>
                      <Text style={styles.noRateText}>
                        No exchange rate available for this pair
                      </Text>
                    </View>
                  )}

                  {/* Trade button */}
                  <TouchableOpacity
                    style={[
                      styles.tradeButton,
                      (resources[selectedFrom] < tradeAmount || !currentRate || expectedOutput <= 0) && styles.tradeButtonDisabled,
                    ]}
                    onPress={handleDirectTrade}
                    disabled={resources[selectedFrom] < tradeAmount || !currentRate || expectedOutput <= 0}
                  >
                    <Text style={styles.tradeButtonText}>
                      {resources[selectedFrom] < tradeAmount ? 'Insufficient Resources' : 'Exchange'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>

            <Text style={styles.tip}>
              {selectedTab === 'merchant'
                ? 'Merchant deals offer better rates than direct exchange!'
                : 'Rates fluctuate over time - watch for good opportunities!'}
            </Text>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  headerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: '#8BC34A',
  },
  headerButtonActive: {
    backgroundColor: '#f1f8e9',
    borderColor: '#4CAF50',
  },
  headerIcon: {
    fontSize: 18,
    marginRight: spacing.xs,
  },
  headerText: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: '#689F38',
  },
  merchantBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  merchantIcon: {
    fontSize: 16,
  },
  merchantTimer: {
    fontSize: fontSizes.xs,
    fontWeight: '600',
    color: '#4CAF50',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    width: '90%',
    maxWidth: 480,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: fontSizes.xl,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  closeButton: {
    fontSize: 24,
    color: colors.textSecondary,
    padding: spacing.xs,
  },
  tabContainer: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cloudSoft,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tabActive: {
    backgroundColor: '#f1f8e9',
    borderColor: '#8BC34A',
  },
  tabText: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: '#689F38',
  },
  tabSubtext: {
    fontSize: fontSizes.xs,
    color: '#4CAF50',
    marginTop: 2,
  },
  contentArea: {
    maxHeight: 380,
  },
  merchantHeader: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    backgroundColor: '#f1f8e9',
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  merchantName: {
    fontSize: fontSizes.lg,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  merchantDesc: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  merchantLeaving: {
    fontSize: fontSizes.xs,
    color: '#8BC34A',
    marginTop: spacing.sm,
    fontWeight: '600',
  },
  dealsList: {
    gap: spacing.sm,
  },
  dealItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cloudSoft,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  dealSoldOut: {
    opacity: 0.5,
    backgroundColor: '#f5f5f5',
  },
  dealInfo: {
    flex: 1,
  },
  dealResources: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dealResourceText: {
    fontSize: fontSizes.md,
    color: colors.textPrimary,
  },
  dealArrow: {
    fontSize: fontSizes.lg,
    color: colors.textSecondary,
  },
  dealTrades: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  dealButton: {
    backgroundColor: '#8BC34A',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
  },
  dealButtonDisabled: {
    backgroundColor: '#e0e0e0',
  },
  dealButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: fontSizes.sm,
  },
  dealButtonTextDisabled: {
    color: '#9e9e9e',
  },
  noMerchant: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  noMerchantIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
    opacity: 0.5,
  },
  noMerchantText: {
    fontSize: fontSizes.md,
    color: colors.textSecondary,
  },
  noMerchantHint: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  exchangeSection: {
    paddingVertical: spacing.sm,
  },
  exchangeTitle: {
    fontSize: fontSizes.lg,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  exchangeHint: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  selectorSection: {
    marginBottom: spacing.md,
  },
  selectorLabel: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  resourceSelector: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  resourceOption: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cloudSoft,
    borderWidth: 2,
    borderColor: 'transparent',
    minWidth: 60,
  },
  resourceOptionSelected: {
    backgroundColor: '#f1f8e9',
    borderColor: '#8BC34A',
  },
  resourceOptionIcon: {
    fontSize: 20,
    marginBottom: 2,
  },
  resourceOptionText: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  resourceOptionTextSelected: {
    color: '#689F38',
    fontWeight: '600',
  },
  amountSection: {
    marginBottom: spacing.md,
  },
  amountButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  amountButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.cloudSoft,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  amountButtonSelected: {
    backgroundColor: '#f1f8e9',
    borderColor: '#8BC34A',
  },
  amountButtonText: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  amountButtonTextSelected: {
    color: '#689F38',
  },
  tradePreview: {
    backgroundColor: '#f5f5f5',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  previewText: {
    fontSize: fontSizes.lg,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  rateText: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  noRateText: {
    fontSize: fontSizes.sm,
    color: '#f44336',
  },
  tradeButton: {
    backgroundColor: '#8BC34A',
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  tradeButtonDisabled: {
    backgroundColor: '#e0e0e0',
  },
  tradeButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: fontSizes.md,
  },
  tip: {
    textAlign: 'center',
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});

export default TradingPanel;
