import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  TextInput,
} from 'react-native';
import { useGameStore } from '../../stores';
import { colors, resourceColors } from '../../theme/colors';
import { fontSizes, spacing, borderRadius } from '../../theme/typography';
import { ResourceType, Island, Airship } from '../../types';
import { TRANSPORTABLE_RESOURCES, AIRSHIP_CARGO_CAPACITY } from '../../config/constants';

interface AirshipInTransitProps {
  airship: Airship;
}

const AirshipInTransit: React.FC<AirshipInTransitProps> = ({ airship }) => {
  const [progress, setProgress] = useState(0);
  const islands = useGameStore(state => state.islands);

  useEffect(() => {
    const updateProgress = () => {
      const now = Date.now();
      const elapsed = now - airship.departureTime;
      const total = airship.travelDurationMs;
      setProgress(Math.min(1, elapsed / total));
    };

    updateProgress();
    const interval = setInterval(updateProgress, 1000);
    return () => clearInterval(interval);
  }, [airship]);

  const sourceIsland = islands.find(i => i.id === airship.sourceIslandId);
  const targetIsland = islands.find(i => i.id === airship.targetIslandId);

  const getResourceIcon = (type: string): string => {
    switch (type) {
      case 'cloudWisps': return '☁️';
      case 'freshWater': return '💧';
      case 'skyOre': return '🪨';
      case 'metalIngots': return '🔩';
      case 'cloudCotton': return '🌸';
      case 'cloth': return '🧵';
      default: return '📦';
    }
  };

  const remainingSeconds = Math.max(0, Math.ceil((airship.arrivalTime - Date.now()) / 1000));

  return (
    <View style={styles.airshipCard}>
      <View style={styles.airshipRoute}>
        <Text style={styles.routeText}>
          {sourceIsland?.name || 'Unknown'} → {targetIsland?.name || 'Unknown'}
        </Text>
        <Text style={styles.timeText}>{remainingSeconds}s</Text>
      </View>
      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBar, { width: `${progress * 100}%` }]} />
      </View>
      <View style={styles.cargoList}>
        {airship.cargo.map((item, idx) => (
          <Text key={idx} style={styles.cargoItem}>
            {getResourceIcon(item.resourceType)} {item.amount}
          </Text>
        ))}
      </View>
    </View>
  );
};

interface SendAirshipModalProps {
  visible: boolean;
  onClose: () => void;
}

const SendAirshipModal: React.FC<SendAirshipModalProps> = ({ visible, onClose }) => {
  const islands = useGameStore(state => state.islands);
  const currentIslandId = useGameStore(state => state.currentIslandId);
  const resources = useGameStore(state => state.resources);
  const sendAirship = useGameStore(state => state.sendAirship);

  const [targetIslandId, setTargetIslandId] = useState<string>('');
  const [cargo, setCargo] = useState<Record<string, number>>({});

  const otherIslands = islands.filter(i => i.id !== currentIslandId);

  useEffect(() => {
    if (visible && otherIslands.length > 0 && !targetIslandId) {
      setTargetIslandId(otherIslands[0].id);
    }
  }, [visible, otherIslands]);

  const getResourceIcon = (type: string): string => {
    switch (type) {
      case 'cloudWisps': return '☁️';
      case 'freshWater': return '💧';
      case 'skyOre': return '🪨';
      case 'metalIngots': return '🔩';
      case 'cloudCotton': return '🌸';
      case 'cloth': return '🧵';
      default: return '📦';
    }
  };

  const getResourceName = (type: string): string => {
    switch (type) {
      case 'cloudWisps': return 'Wisps';
      case 'freshWater': return 'Water';
      case 'skyOre': return 'Ore';
      case 'metalIngots': return 'Ingots';
      case 'cloudCotton': return 'Cotton';
      case 'cloth': return 'Cloth';
      default: return type;
    }
  };

  const totalCargo = Object.values(cargo).reduce((sum, val) => sum + (val || 0), 0);

  const handleSend = () => {
    if (!targetIslandId || totalCargo === 0) return;

    const cargoItems = Object.entries(cargo)
      .filter(([_, amount]) => amount > 0)
      .map(([resourceType, amount]) => ({
        resourceType: resourceType as ResourceType,
        amount,
      }));

    const success = sendAirship(targetIslandId, cargoItems);
    if (success) {
      setCargo({});
      onClose();
    }
  };

  const updateCargo = (resource: string, value: string) => {
    const amount = parseInt(value) || 0;
    const maxAmount = Math.min(
      resources[resource as keyof typeof resources] || 0,
      AIRSHIP_CARGO_CAPACITY - totalCargo + (cargo[resource] || 0)
    );
    setCargo({ ...cargo, [resource]: Math.max(0, Math.min(amount, maxAmount)) });
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Send Airship</Text>

          {/* Destination Selection */}
          <Text style={styles.sectionTitle}>Destination</Text>
          <ScrollView horizontal style={styles.destinationList}>
            {otherIslands.map(island => (
              <TouchableOpacity
                key={island.id}
                style={[
                  styles.destinationBtn,
                  targetIslandId === island.id && styles.destinationBtnActive,
                ]}
                onPress={() => setTargetIslandId(island.id)}
              >
                <Text style={styles.destinationText}>{island.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Cargo Selection */}
          <Text style={styles.sectionTitle}>
            Cargo ({totalCargo}/{AIRSHIP_CARGO_CAPACITY})
          </Text>
          <ScrollView style={styles.cargoSelection}>
            {TRANSPORTABLE_RESOURCES.map(resource => {
              const available = resources[resource as keyof typeof resources] || 0;
              if (available === 0) return null;
              return (
                <View key={resource} style={styles.cargoRow}>
                  <Text style={styles.cargoLabel}>
                    {getResourceIcon(resource)} {getResourceName(resource)}
                  </Text>
                  <Text style={styles.cargoAvailable}>({Math.floor(available)})</Text>
                  <TextInput
                    style={styles.cargoInput}
                    keyboardType="number-pad"
                    value={cargo[resource]?.toString() || ''}
                    onChangeText={(val) => updateCargo(resource, val)}
                    placeholder="0"
                  />
                </View>
              );
            })}
          </ScrollView>

          {/* Actions */}
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sendBtn, totalCargo === 0 && styles.sendBtnDisabled]}
              onPress={handleSend}
              disabled={totalCargo === 0}
            >
              <Text style={styles.sendBtnText}>Send</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export const AirshipPanel: React.FC = () => {
  const [showModal, setShowModal] = useState(false);
  const airships = useGameStore(state => state.airships);
  const hasAirshipDock = useGameStore(state => state.hasAirshipDock);
  const islands = useGameStore(state => state.islands);

  if (!hasAirshipDock()) {
    return null;
  }

  const hasMultipleIslands = islands.length > 1;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Airships</Text>
        {hasMultipleIslands && (
          <TouchableOpacity
            style={styles.sendButton}
            onPress={() => setShowModal(true)}
          >
            <Text style={styles.sendButtonText}>+ Send</Text>
          </TouchableOpacity>
        )}
      </View>

      {airships.length === 0 ? (
        <Text style={styles.emptyText}>
          {hasMultipleIslands ? 'No airships in transit' : 'Unlock more islands to send airships'}
        </Text>
      ) : (
        <ScrollView style={styles.airshipList}>
          {airships.map(airship => (
            <AirshipInTransit key={airship.id} airship={airship} />
          ))}
        </ScrollView>
      )}

      <SendAirshipModal visible={showModal} onClose={() => setShowModal(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: fontSizes.lg,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  sendButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
  },
  sendButtonText: {
    color: colors.textOnDark,
    fontWeight: '600',
    fontSize: fontSizes.sm,
  },
  emptyText: {
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  airshipList: {
    maxHeight: 150,
  },
  airshipCard: {
    backgroundColor: colors.cloudSoft,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  airshipRoute: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  routeText: {
    fontSize: fontSizes.sm,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  timeText: {
    fontSize: fontSizes.sm,
    color: colors.primary,
    fontWeight: '600',
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: colors.cloudShadow,
    borderRadius: 2,
    marginBottom: spacing.xs,
  },
  progressBar: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  cargoList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  cargoItem: {
    fontSize: fontSizes.xs,
    color: colors.textSecondary,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.lg,
    maxHeight: '70%',
  },
  modalTitle: {
    fontSize: fontSizes.xl,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: spacing.lg,
    color: colors.textPrimary,
  },
  sectionTitle: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    marginBottom: spacing.sm,
    color: colors.textPrimary,
  },
  destinationList: {
    marginBottom: spacing.md,
  },
  destinationBtn: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.cloudSoft,
    borderRadius: borderRadius.md,
    marginRight: spacing.sm,
  },
  destinationBtnActive: {
    backgroundColor: colors.primary,
  },
  destinationText: {
    color: colors.textPrimary,
    fontWeight: '500',
  },
  cargoSelection: {
    maxHeight: 200,
    marginBottom: spacing.md,
  },
  cargoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cargoLabel: {
    flex: 1,
    fontSize: fontSizes.md,
    color: colors.textPrimary,
  },
  cargoAvailable: {
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginRight: spacing.sm,
  },
  cargoInput: {
    width: 60,
    height: 36,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.sm,
    textAlign: 'center',
    fontSize: fontSizes.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    backgroundColor: colors.cloudShadow,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  sendBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
  sendBtnText: {
    color: colors.textOnDark,
    fontWeight: '600',
  },
});

export default AirshipPanel;
