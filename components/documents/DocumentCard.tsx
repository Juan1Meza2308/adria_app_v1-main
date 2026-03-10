import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { FileText, MapPin, ArrowRight, Package } from 'lucide-react-native';
import { TransportDocument } from '../../types/document';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import StatusBadge from '../ui/StatusBadge';

interface DocumentCardProps {
  document: TransportDocument;
  onPress?: () => void;
}

export default function DocumentCard({ document, onPress }: DocumentCardProps) {
  const goodsCount = document.dangerousGoods.length;
  const mainGood = document.dangerousGoods[0];

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.9}>
      <View style={styles.header}>
        <View style={styles.docNumberRow}>
          <View style={styles.iconBlock}>
            <FileText color={Colors.orange.dark} size={16} strokeWidth={2} />
          </View>
          <Text style={styles.docNumber}>{document.documentNumber}</Text>
        </View>
        <StatusBadge status={document.status} type="document" />
      </View>

      <View style={styles.routeRow}>
        <View style={styles.endpoint}>
          <View style={[styles.dot, styles.dotOrigin]} />
          <View style={styles.endpointText}>
            <Text style={styles.endpointLabel}>Expedidor</Text>
            <Text style={styles.endpointValue} numberOfLines={1}>{document.expeditor.city}</Text>
          </View>
        </View>

        <View style={styles.routeLine}>
          <View style={styles.lineBar} />
          <ArrowRight color={Colors.text.tertiary} size={14} />
        </View>

        <View style={[styles.endpoint, styles.endpointRight]}>
          <View style={styles.endpointText}>
            <Text style={[styles.endpointLabel, { textAlign: 'right' }]}>Destinatario</Text>
            <Text style={[styles.endpointValue, { textAlign: 'right' }]} numberOfLines={1}>{document.recipient.city}</Text>
          </View>
          <View style={[styles.dot, styles.dotDest]} />
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.footerItem}>
          <Package color={Colors.text.tertiary} size={13} strokeWidth={2} />
          <Text style={styles.footerText}>
            {goodsCount} {goodsCount === 1 ? 'mercancía' : 'mercancías'}
            {mainGood && ` · UN${mainGood.unNumber}`}
          </Text>
        </View>
        <Text style={styles.date}>{new Date(document.transportDate).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  docNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  iconBlock: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.background.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docNumber: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  endpoint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  endpointRight: {
    justifyContent: 'flex-end',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  dotOrigin: {
    backgroundColor: Colors.orange.dark,
  },
  dotDest: {
    backgroundColor: Colors.status.info,
  },
  endpointText: {
    flex: 1,
  },
  endpointLabel: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    fontWeight: FontWeight.medium,
  },
  endpointValue: {
    fontSize: FontSize.sm,
    color: Colors.text.primary,
    fontWeight: FontWeight.semibold,
  },
  routeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  lineBar: {
    width: 16,
    height: 1,
    backgroundColor: Colors.border.default,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  footerText: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
  },
  date: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    fontWeight: FontWeight.medium,
  },
});
