import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  iconBgColor?: string;
  trend?: { value: number; isPositive: boolean };
  subtitle?: string;
}

export default function StatCard({ label, value, icon, iconBgColor = Colors.background.peach, trend, subtitle }: StatCardProps) {
  return (
    <View style={styles.card}>
      <View style={[styles.iconBlock, { backgroundColor: iconBgColor }]}>{icon}</View>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {trend && (
        <Text style={[styles.trend, { color: trend.isPositive ? Colors.status.success : Colors.status.error }]}>
          {trend.isPositive ? '+' : ''}{trend.value}%
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    flex: 1,
    minWidth: 140,
    borderWidth: 1,
    borderColor: Colors.border.light,
    ...Shadow.sm,
  },
  iconBlock: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  value: {
    fontSize: FontSize['3xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    marginBottom: 2,
  },
  label: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    fontWeight: FontWeight.medium,
  },
  subtitle: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    marginTop: 2,
  },
  trend: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
    marginTop: 4,
  },
});
