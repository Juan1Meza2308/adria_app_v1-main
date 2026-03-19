import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MapPin, Navigation, Shield, ArrowRight } from 'lucide-react-native';
import { Route } from '../../types/route';
import { Colors, RouteStatusColors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import StatusBadge from '../ui/StatusBadge';

interface RouteCardProps {
  route: Route;
  onPress?: () => void;
}

function SignageIndicator({ status, score }: { status: Route['signageStatus']; score?: number }) {
  const config: Record<Route['signageStatus'], { bg: string; text: string; label: string }> = {
    not_validated: { bg: Colors.status.neutralBg, text: Colors.status.neutral, label: 'Sin validar' },
    pending: { bg: Colors.status.warningBg, text: Colors.status.warning, label: 'Pendiente' },
    compliant: { bg: Colors.status.successBg, text: Colors.status.success, label: `OK ${score ?? ''}%` },
    warning: { bg: Colors.status.warningBg, text: Colors.status.warning, label: `Aviso ${score ?? ''}%` },
    non_compliant: { bg: Colors.status.errorBg, text: Colors.status.error, label: 'No conforme' },
  };
  const c = config[status];
  return (
    <View style={[styles.signageBadge, { backgroundColor: c.bg }]}>
      <Shield color={c.text} size={11} strokeWidth={2.5} />
      <Text style={[styles.signageLabel, { color: c.text }]}>{c.label}</Text>
    </View>
  );
}

export default function RouteCard({ route, onPress }: RouteCardProps) {
  const isActive = route.status === 'active';
  const durationH = Math.floor(route.estimatedDurationMin / 60);
  const durationM = route.estimatedDurationMin % 60;

  return (
    <TouchableOpacity
      style={[styles.card, isActive && styles.cardActive]}
      onPress={onPress}
      activeOpacity={0.9}
    >
      {isActive && (
        <View style={styles.activeBanner}>
          <Navigation color={Colors.orange.dark} size={12} strokeWidth={2.5} />
          <Text style={styles.activeBannerText}>EN CURSO</Text>
        </View>
      )}

      <View style={styles.header}>
        <View style={styles.routeInfo}>
          <View style={styles.stopsCol}>
            <View style={styles.stopRow}>
              <View style={[styles.stopDot, styles.dotOrigin]} />
              <View>
                <Text style={styles.stopLabel}>Origen</Text>
                <Text style={styles.stopValue} numberOfLines={1}>{route.origin.name}</Text>
                <Text style={styles.stopCity} numberOfLines={1}>{route.origin.address.split(',').pop()?.trim()}</Text>
              </View>
            </View>

            <View style={styles.vertLine} />

            <View style={styles.stopRow}>
              <View style={[styles.stopDot, styles.dotDest]} />
              <View>
                <Text style={styles.stopLabel}>Destino</Text>
                <Text style={styles.stopValue} numberOfLines={1}>{route.destination.name}</Text>
                <Text style={styles.stopCity} numberOfLines={1}>{route.destination.address.split(',').pop()?.trim()}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.metaCol}>
          <StatusBadge status={route.status} type="route" />
          <View style={styles.distanceBlock}>
            <Text style={styles.distanceValue}>{route.distanceKm} km</Text>
            <Text style={styles.durationText}>{durationH}h {durationM}m</Text>
          </View>
        </View>
      </View>

      {isActive && route.progressPercent !== undefined && (
        <View style={styles.progressSection}>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${route.progressPercent}%` }]} />
          </View>
          <Text style={styles.progressText}>{route.progressPercent}% completado</Text>
        </View>
      )}

      <View style={styles.footer}>
        <SignageIndicator status={route.signageStatus} score={route.signageScore} />
        <View style={styles.footerRight}>
          <Text style={styles.viewDetail}>Ver detalle</Text>
          <ArrowRight color={Colors.orange.dark} size={14} strokeWidth={2} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.border.light,
    gap: Spacing.md,
    ...Shadow.sm,
  },
  cardActive: {
    borderColor: Colors.orange.light,
    borderWidth: 1.5,
  },
  activeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.background.peach,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    marginBottom: -Spacing.xs,
  },
  activeBannerText: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: Colors.orange.dark,
    letterSpacing: 0.5,
  },
  header: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  routeInfo: {
    flex: 1,
  },
  stopsCol: {
    gap: 0,
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stopDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 14,
    flexShrink: 0,
  },
  dotOrigin: {
    backgroundColor: Colors.orange.dark,
  },
  dotDest: {
    backgroundColor: Colors.status.info,
  },
  vertLine: {
    width: 1,
    height: 14,
    backgroundColor: Colors.border.default,
    marginLeft: 4.5,
  },
  stopLabel: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    fontWeight: FontWeight.medium,
  },
  stopValue: {
    fontSize: FontSize.sm,
    color: Colors.text.primary,
    fontWeight: FontWeight.semibold,
    maxWidth: 160,
  },
  stopCity: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
  },
  metaCol: {
    alignItems: 'flex-end',
    gap: Spacing.sm,
  },
  distanceBlock: {
    alignItems: 'flex-end',
  },
  distanceValue: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  durationText: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
  },
  progressSection: {
    gap: 4,
  },
  progressBar: {
    height: 6,
    backgroundColor: Colors.background.beige,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.full,
  },
  progressText: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    textAlign: 'right',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  signageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  signageLabel: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  viewDetail: {
    fontSize: FontSize.sm,
    color: Colors.orange.dark,
    fontWeight: FontWeight.semibold,
  },
});
