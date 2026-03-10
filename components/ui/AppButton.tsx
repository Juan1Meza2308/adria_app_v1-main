import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../constants/colors';
import { Radius, FontSize, FontWeight, Spacing } from '../../constants/theme';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  isLoading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

const sizeStyles: Record<Size, { paddingVertical: number; paddingHorizontal: number; fontSize: number; borderRadius: number }> = {
  sm: { paddingVertical: 8, paddingHorizontal: 14, fontSize: FontSize.sm, borderRadius: Radius.md },
  md: { paddingVertical: 13, paddingHorizontal: 20, fontSize: FontSize.base, borderRadius: Radius.lg },
  lg: { paddingVertical: 16, paddingHorizontal: 24, fontSize: FontSize.lg, borderRadius: Radius.lg },
};

export default function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  icon,
  iconPosition = 'left',
  style,
  textStyle,
  fullWidth = false,
}: AppButtonProps) {
  const sz = sizeStyles[size];
  const isDisabled = disabled || isLoading;

  const content = (
    <View style={[styles.inner, { gap: icon ? 8 : 0 }]}>
      {icon && iconPosition === 'left' && <View style={{ opacity: isDisabled ? 0.5 : 1 }}>{icon}</View>}
      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? Colors.text.inverse : Colors.orange.dark}
        />
      ) : (
        <Text
          style={[
            styles.label,
            { fontSize: sz.fontSize, fontWeight: FontWeight.semibold },
            variant === 'primary' && styles.labelPrimary,
            variant === 'secondary' && styles.labelSecondary,
            variant === 'outline' && styles.labelOutline,
            variant === 'ghost' && styles.labelGhost,
            variant === 'danger' && styles.labelDanger,
            isDisabled && { opacity: 0.6 },
            textStyle,
          ]}
        >
          {label}
        </Text>
      )}
      {icon && iconPosition === 'right' && <View style={{ opacity: isDisabled ? 0.5 : 1 }}>{icon}</View>}
    </View>
  );

  const containerStyle: ViewStyle = {
    borderRadius: sz.borderRadius,
    paddingVertical: sz.paddingVertical,
    paddingHorizontal: sz.paddingHorizontal,
    alignSelf: fullWidth ? 'stretch' : 'flex-start',
    opacity: isDisabled ? 0.7 : 1,
    overflow: 'hidden',
  };

  if (variant === 'primary') {
    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={isDisabled}
        activeOpacity={0.85}
        style={[containerStyle, style]}
      >
        <LinearGradient
          colors={[Colors.orange.dark, Colors.orange.base]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        {content}
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.8}
      style={[
        containerStyle,
        variant === 'secondary' && styles.secondary,
        variant === 'outline' && styles.outline,
        variant === 'ghost' && styles.ghost,
        variant === 'danger' && styles.danger,
        style,
      ]}
    >
      {content}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
  labelPrimary: {
    color: Colors.text.inverse,
  },
  labelSecondary: {
    color: Colors.orange.dark,
  },
  labelOutline: {
    color: Colors.orange.dark,
  },
  labelGhost: {
    color: Colors.text.secondary,
  },
  labelDanger: {
    color: Colors.status.error,
  },
  secondary: {
    backgroundColor: Colors.background.peach,
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: Colors.orange.dark,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  danger: {
    backgroundColor: Colors.status.errorBg,
    borderWidth: 1,
    borderColor: Colors.status.errorBorder,
  },
});
