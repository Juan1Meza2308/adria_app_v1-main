import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { DocumentStatusColors, RouteStatusColors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

type BadgeType = 'document' | 'route' | 'custom';

interface StatusBadgeProps {
  status: string;
  type?: BadgeType;
  customColors?: { bg: string; text: string; border: string; label: string };
  size?: 'sm' | 'md';
}

function getColors(status: string, type: BadgeType, custom?: { bg: string; text: string; border: string; label: string }) {
  if (custom) return custom;
  if (type === 'document') {
    return (DocumentStatusColors as any)[status] ?? { bg: '#F3F4F6', text: '#6B7280', border: '#D1D5DB', label: status };
  }
  if (type === 'route') {
    return (RouteStatusColors as any)[status] ?? { bg: '#F3F4F6', text: '#6B7280', border: '#D1D5DB', label: status };
  }
  return { bg: '#F3F4F6', text: '#6B7280', border: '#D1D5DB', label: status };
}

export default function StatusBadge({ status, type = 'custom', customColors, size = 'sm' }: StatusBadgeProps) {
  const colors = getColors(status, type, customColors);
  const isSm = size === 'sm';

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
          paddingVertical: isSm ? 3 : 5,
          paddingHorizontal: isSm ? 8 : 12,
        },
      ]}
    >
      <Text
        style={[
          styles.label,
          {
            color: colors.text,
            fontSize: isSm ? FontSize.xs : FontSize.sm,
            fontWeight: FontWeight.semibold,
          },
        ]}
      >
        {colors.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: Radius.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  label: {
    letterSpacing: 0.2,
  },
});
