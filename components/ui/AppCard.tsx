import React from 'react';
import { View, StyleSheet, ViewStyle, TouchableOpacity } from 'react-native';
import { Colors } from '../../constants/colors';
import { Radius, Shadow, Spacing } from '../../constants/theme';

interface AppCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  padding?: number;
  noBorder?: boolean;
}

export default function AppCard({ children, style, onPress, padding = Spacing.base, noBorder = false }: AppCardProps) {
  const cardStyle = [
    styles.card,
    { padding },
    !noBorder && styles.border,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.9} style={cardStyle}>
        {children}
      </TouchableOpacity>
    );
  }

  return <View style={cardStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius['2xl'],
    ...Shadow.md,
  },
  border: {
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
});
