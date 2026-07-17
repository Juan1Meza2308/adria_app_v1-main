/**
 * ForceUpdateModal — pantalla bloqueante de actualización obligatoria.
 *
 * Se monta sobre el <Stack> raíz cuando appVersionStore detecta que la versión
 * instalada está por debajo de `minVersion`. No expone forma de cerrarla:
 * sin botón de cierre, sin tap-fuera, y en Android se intercepta el botón físico
 * de "atrás" para que no la salte.
 */
import { useEffect } from 'react';
import { Modal, View, Text, StyleSheet, BackHandler, Linking, Platform } from 'react-native';
import { Rocket, Download } from 'lucide-react-native';
import AppButton from './AppButton';
import { Colors } from '../../constants/colors';
import { Radius, Spacing, FontSize, FontWeight, Shadow } from '../../constants/theme';
import { useAppVersionStore } from '../../store/appVersionStore';

export default function ForceUpdateModal() {
  const { updateRequired, updateUrl } = useAppVersionStore();

  useEffect(() => {
    if (!updateRequired || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [updateRequired]);

  if (!updateRequired) return null;

  const handleUpdate = () => {
    if (updateUrl) Linking.openURL(updateUrl);
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Rocket color={Colors.text.inverse} size={32} />
          </View>

          <Text style={styles.title}>Nueva versión disponible</Text>
          <Text style={styles.subtitle}>
            Para seguir usando Adria de forma segura, actualiza a la última versión disponible.
          </Text>

          <AppButton
            label="Actualizar ahora"
            onPress={handleUpdate}
            variant="primary"
            size="lg"
            fullWidth
            icon={<Download color={Colors.text.inverse} size={18} />}
          />

          <Text style={styles.footnote}>No es posible continuar sin actualizar</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(26, 26, 26, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: Colors.background.cream,
    borderRadius: Radius['2xl'],
    paddingTop: Spacing['2xl'],
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    ...Shadow.lg,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: Radius.xl,
    backgroundColor: Colors.orange.dark,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing.xl,
  },
  footnote: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
});
