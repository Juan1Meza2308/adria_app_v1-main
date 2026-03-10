import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { TriangleAlert as AlertTriangle, Info, CircleCheck as CheckCircle, Circle as XCircle, X } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

type BannerVariant = 'warning' | 'info' | 'success' | 'error';

interface AlertBannerProps {
  variant?: BannerVariant;
  title: string;
  message?: string;
  onDismiss?: () => void;
  action?: { label: string; onPress: () => void };
}

const variantConfig: Record<BannerVariant, { bg: string; border: string; text: string; icon: React.ReactNode }> = {
  warning: {
    bg: Colors.status.warningBg,
    border: Colors.status.warningBorder,
    text: Colors.status.warning,
    icon: <AlertTriangle color={Colors.status.warning} size={18} strokeWidth={2} />,
  },
  info: {
    bg: Colors.status.infoBg,
    border: Colors.status.infoBorder,
    text: Colors.status.info,
    icon: <Info color={Colors.status.info} size={18} strokeWidth={2} />,
  },
  success: {
    bg: Colors.status.successBg,
    border: Colors.status.successBorder,
    text: Colors.status.success,
    icon: <CheckCircle color={Colors.status.success} size={18} strokeWidth={2} />,
  },
  error: {
    bg: Colors.status.errorBg,
    border: Colors.status.errorBorder,
    text: Colors.status.error,
    icon: <XCircle color={Colors.status.error} size={18} strokeWidth={2} />,
  },
};

export default function AlertBanner({ variant = 'warning', title, message, onDismiss, action }: AlertBannerProps) {
  const config = variantConfig[variant];

  return (
    <View style={[styles.container, { backgroundColor: config.bg, borderColor: config.border }]}>
      <View style={styles.iconBlock}>{config.icon}</View>
      <View style={styles.content}>
        <Text style={[styles.title, { color: config.text }]}>{title}</Text>
        {message && <Text style={[styles.message, { color: config.text }]}>{message}</Text>}
        {action && (
          <TouchableOpacity onPress={action.onPress}>
            <Text style={[styles.actionLabel, { color: config.text }]}>{action.label}</Text>
          </TouchableOpacity>
        )}
      </View>
      {onDismiss && (
        <TouchableOpacity onPress={onDismiss} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <X color={config.text} size={16} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  iconBlock: {
    marginTop: 1,
  },
  content: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  message: {
    fontSize: FontSize.xs,
    lineHeight: 18,
    opacity: 0.85,
  },
  actionLabel: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    marginTop: 2,
    textDecorationLine: 'underline',
  },
});
