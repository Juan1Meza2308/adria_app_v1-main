import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Alert,
  Platform,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { X, Link2, Mail, Check, MessageCircle, Clock } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';

interface ShareRouteModalProps {
  visible: boolean;
  onClose: () => void;
  onGenerateLink: () => Promise<string>;
  routeLabel?: string;
}

export default function ShareRouteModal({
  visible,
  onClose,
  onGenerateLink,
  routeLabel,
}: ShareRouteModalProps) {
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setShareUrl(null);
    setError(null);
    setCopied(false);
    setGenerating(true);
    onGenerateLink()
      .then((url) => {
        if (!cancelled) setShareUrl(url);
      })
      .catch(() => {
        if (!cancelled) setError('No se pudo generar el enlace. Inténtalo de nuevo.');
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, onGenerateLink]);

  const message = routeLabel
    ? `Sigue mi ruta ADR en tiempo real (${routeLabel}) en ADRIA.\nEnlace seguro: ${shareUrl ?? ''}`
    : `Sigue mi ruta ADR en tiempo real en ADRIA.\nEnlace seguro: ${shareUrl ?? ''}`;

  const handleCopy = async () => {
    if (!shareUrl) return;
    await Clipboard.setStringAsync(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsApp = async () => {
    if (!shareUrl) return;
    const url = `whatsapp://send?text=${encodeURIComponent(message)}`;
    const fallback = `https://wa.me/?text=${encodeURIComponent(message)}`;
    try {
      const canOpen = await Linking.canOpenURL(url);
      await Linking.openURL(canOpen ? url : fallback);
    } catch {
      Alert.alert('WhatsApp no disponible', 'No se pudo abrir WhatsApp en este dispositivo.');
    }
  };

  const handleEmail = async () => {
    if (!shareUrl) return;
    const subject = 'Seguimiento de ruta ADR en tiempo real';
    const body = message;
    const url = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Correo no disponible', 'No se pudo abrir la aplicación de correo.');
    }
  };

  const disabled = !shareUrl || generating;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Compartir ruta</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X color={Colors.text.secondary} size={22} />
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            Genera un enlace público para compartir tu ubicación en tiempo real.
          </Text>

          <View style={styles.validityRow}>
            <Clock color={Colors.status.info} size={14} />
            <Text style={styles.validityText}>El enlace es válido durante 30 días.</Text>
          </View>

          <View style={styles.linkBox}>
            {generating ? (
              <View style={styles.linkLoading}>
                <ActivityIndicator color={Colors.orange.dark} size="small" />
                <Text style={styles.linkLoadingText}>Generando enlace seguro…</Text>
              </View>
            ) : error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : (
              <Text style={styles.linkText} numberOfLines={2}>
                {shareUrl}
              </Text>
            )}
          </View>

          <TouchableOpacity
            style={[styles.optionRow, disabled && styles.optionDisabled]}
            onPress={handleCopy}
            disabled={disabled}
            activeOpacity={0.7}
          >
            <View style={[styles.optionIcon, { backgroundColor: Colors.status.infoBg }]}>
              {copied ? (
                <Check color={Colors.status.success} size={20} />
              ) : (
                <Link2 color={Colors.status.info} size={20} />
              )}
            </View>
            <View style={styles.optionText}>
              <Text style={styles.optionTitle}>
                {copied ? 'Enlace copiado' : 'Copiar enlace'}
              </Text>
              <Text style={styles.optionDesc}>
                {copied ? 'Listo para pegar donde quieras' : 'Al portapapeles'}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.optionRow, disabled && styles.optionDisabled]}
            onPress={handleWhatsApp}
            disabled={disabled}
            activeOpacity={0.7}
          >
            <View style={[styles.optionIcon, { backgroundColor: '#E7F9EF' }]}>
              <MessageCircle color="#25D366" size={20} />
            </View>
            <View style={styles.optionText}>
              <Text style={styles.optionTitle}>Enviar por WhatsApp</Text>
              <Text style={styles.optionDesc}>Abre la app con el mensaje listo</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.optionRow, disabled && styles.optionDisabled]}
            onPress={handleEmail}
            disabled={disabled}
            activeOpacity={0.7}
          >
            <View style={[styles.optionIcon, { backgroundColor: Colors.background.peach }]}>
              <Mail color={Colors.orange.dark} size={20} />
            </View>
            <View style={styles.optionText}>
              <Text style={styles.optionTitle}>Enviar por email</Text>
              <Text style={styles.optionDesc}>Abre tu cliente de correo</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.background.white,
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Platform.OS === 'ios' ? Spacing['3xl'] : Spacing.xl,
    ...Shadow.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  title: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.peach,
  },
  subtitle: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
    lineHeight: 18,
  },
  validityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.status.infoBg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    alignSelf: 'flex-start',
    marginBottom: Spacing.md,
  },
  validityText: {
    fontSize: FontSize.xs,
    color: Colors.status.info,
    fontWeight: FontWeight.semibold,
  },
  linkBox: {
    backgroundColor: Colors.background.cream,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border.light,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.lg,
    minHeight: 52,
    justifyContent: 'center',
  },
  linkText: {
    fontSize: FontSize.sm,
    color: Colors.text.primary,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
  },
  linkLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  linkLoadingText: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
  },
  errorText: {
    fontSize: FontSize.sm,
    color: Colors.status.error,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
    gap: Spacing.md,
  },
  optionDisabled: {
    opacity: 0.5,
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
  },
  optionTitle: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
  },
  optionDesc: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    marginTop: 2,
  },
});
