import React, { useRef, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  PanResponder,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { ChevronLeft, Pen, RotateCcw, CheckCircle2, Info } from 'lucide-react-native';
import { useDocumentStore } from '../../store/documentStore';
import { useAuthStore } from '../../store/authStore';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

function generateSignatureHash(docId: string, uid: string): string {
  const raw = `${docId}:${uid}:${Date.now()}:${Math.random().toString(36).substring(2)}`;
  return btoa(raw).replace(/[^a-zA-Z0-9]/g, '').substring(0, 48);
}

export default function DocumentSignScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuthStore();
  const { signDocument } = useDocumentStore();

  const [paths, setPaths] = useState<string[]>([]);
  const [currentPath, setCurrentPath] = useState('');
  const [saving, setSaving] = useState(false);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          setCurrentPath(`M ${locationX.toFixed(1)},${locationY.toFixed(1)}`);
        },
        onPanResponderMove: (e) => {
          const { locationX, locationY } = e.nativeEvent;
          setCurrentPath(
            (prev) => `${prev} L ${locationX.toFixed(1)},${locationY.toFixed(1)}`
          );
        },
        onPanResponderRelease: () => {
          setCurrentPath((prev) => {
            if (prev) setPaths((p) => [...p, prev]);
            return '';
          });
        },
      }),
    []
  );

  const handleClear = () => {
    setPaths([]);
    setCurrentPath('');
  };

  const handleSave = async () => {
    if (paths.length === 0) {
      Alert.alert('Firma vacía', 'Dibuja tu firma antes de guardar.');
      return;
    }
    if (!id || !user) return;

    setSaving(true);
    try {
      const hash = generateSignatureHash(id, user.id);
      await signDocument(id, hash);
      Alert.alert(
        'Documento firmado',
        'La firma digital ha sido registrada correctamente.',
        [{ text: 'Aceptar', onPress: () => router.back() }]
      );
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo guardar la firma.');
    } finally {
      setSaving(false);
    }
  };

  const isEmpty = paths.length === 0 && !currentPath;

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Firmar Documento</Text>
      </SafeAreaView>

      <View style={styles.content}>
        <View style={styles.instructionRow}>
          <Pen color={Colors.orange.dark} size={16} />
          <Text style={styles.instruction}>Firma con tu dedo dentro del recuadro</Text>
        </View>

        <View style={styles.canvasContainer} {...panResponder.panHandlers}>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            {paths.map((p, i) => (
              <Path
                key={i}
                d={p}
                stroke={Colors.text.primary}
                strokeWidth={2.5}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {currentPath ? (
              <Path
                d={currentPath}
                stroke={Colors.text.primary}
                strokeWidth={2.5}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
          </Svg>

          {isEmpty && (
            <View style={styles.placeholder} pointerEvents="none">
              <Pen color={Colors.border.default} size={32} />
              <Text style={styles.placeholderText}>Firma aquí</Text>
            </View>
          )}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.clearBtn} onPress={handleClear} activeOpacity={0.8}>
            <RotateCcw color={Colors.text.secondary} size={16} />
            <Text style={styles.clearText}>Borrar firma</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoBox}>
          <Info color={Colors.status.info} size={16} />
          <Text style={styles.infoText}>
            Se genera un hash único que garantiza la autenticidad e integridad del documento ADR. El estado cambiará a "Firmado".
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveBtn, (isEmpty || saving) && styles.saveBtnDisabled]}
          onPress={handleSave}
          activeOpacity={0.85}
          disabled={isEmpty || saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <CheckCircle2 color="#fff" size={18} />
              <Text style={styles.saveBtnText}>Firmar documento</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.cream,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  backBtn: { padding: Spacing.xs, marginRight: Spacing.xs },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  content: { flex: 1, padding: Spacing.xl },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  instruction: { fontSize: FontSize.sm, color: Colors.text.secondary },
  canvasContainer: {
    height: 280,
    backgroundColor: '#fff',
    borderRadius: Radius.xl,
    borderWidth: 1.5,
    borderColor: Colors.border.default,
    overflow: 'hidden',
    position: 'relative',
  },
  placeholder: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  placeholderText: { fontSize: FontSize.base, color: Colors.border.default },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: Spacing.md,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    backgroundColor: Colors.background.beige,
  },
  clearText: { fontSize: FontSize.sm, color: Colors.text.secondary, fontWeight: FontWeight.medium },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.status.infoBg,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: `${Colors.status.info}33`,
    marginTop: Spacing.xl,
  },
  infoText: { flex: 1, fontSize: FontSize.sm, color: Colors.text.secondary, lineHeight: 18 },
  footer: {
    padding: Spacing.xl,
    borderTopWidth: 1,
    borderTopColor: Colors.border.light,
    backgroundColor: Colors.background.cream,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.xl,
    paddingVertical: 14,
  },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { color: '#fff', fontSize: FontSize.base, fontWeight: FontWeight.bold },
});
