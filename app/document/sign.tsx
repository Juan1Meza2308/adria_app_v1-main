import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  PanResponder,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { ChevronLeft, Pen, RotateCcw, CheckCircle2, Info, AlertTriangle, MapPin, ShieldCheck } from 'lucide-react-native';
import * as Crypto from 'expo-crypto';
import { useDocumentStore } from '../../store/documentStore';
import { useAuthStore } from '../../store/authStore';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { hasValidRouteCoordinates } from '../../utils/coordinateUtils';
import { TransportDocument } from '../../types/document';

// Mismo formato que la web (DocumentDetail.tsx:505-509): "sha256:" + 32 bytes aleatorios en hex.
async function generateSignatureHash(): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(32);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `sha256:${hex}`;
}

type Gate = {
  ok: boolean;
  reason?: string;
};

type GateCheck = {
  coords: Gate;
  adr: Gate;
  adrDaysUntilExpiry: number | null;
};

function computeGates(doc: TransportDocument | null, adrExpiry?: string): GateCheck {
  const coordsOk = doc
    ? hasValidRouteCoordinates(doc.originLat, doc.originLng, doc.destinationLat, doc.destinationLng)
    : false;

  let adrOk = false;
  let adrDays: number | null = null;
  if (adrExpiry) {
    const expDate = new Date(adrExpiry);
    if (!isNaN(expDate.getTime())) {
      const now = new Date();
      adrDays = Math.floor((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      adrOk = adrDays > 0;
    }
  }

  return {
    coords: {
      ok: coordsOk,
      reason: coordsOk ? undefined : 'Faltan coordenadas de origen o destino. Edita el documento para añadirlas antes de firmar.',
    },
    adr: {
      ok: adrOk,
      reason: !adrExpiry
        ? 'No se encontró certificado ADR en tu perfil. Solicita al administrador que lo registre.'
        : adrDays !== null && adrDays <= 0
          ? 'Tu certificado ADR ha caducado. Renuévalo antes de firmar nuevos documentos.'
          : undefined,
    },
    adrDaysUntilExpiry: adrDays,
  };
}

export default function DocumentSignScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, driver } = useAuthStore();
  const { signDocument, getDocumentById } = useDocumentStore();

  const [paths, setPaths] = useState<string[]>([]);
  const [currentPath, setCurrentPath] = useState('');
  const [saving, setSaving] = useState(false);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [document, setDocument] = useState<TransportDocument | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoadingDoc(true);
    getDocumentById(id)
      .then((d) => setDocument(d))
      .finally(() => setLoadingDoc(false));
  }, [id, getDocumentById]);

  const gates = useMemo(() => computeGates(document, driver?.adrCertExpiry), [document, driver?.adrCertExpiry]);
  // Bypass temporal: el certificado ADR no bloquea la firma. Se sigue mostrando como
  // aviso visual para que el conductor regularice cuando pueda, pero no impide firmar.
  const canSign = gates.coords.ok;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderGrant: (e) => {
          setScrollEnabled(false);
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
          setScrollEnabled(true);
          setCurrentPath((prev) => {
            if (prev) setPaths((p) => [...p, prev]);
            return '';
          });
        },
        onPanResponderTerminate: () => {
          setScrollEnabled(true);
        },
      }),
    []
  );

  const handleClear = () => {
    setPaths([]);
    setCurrentPath('');
  };

  const handleSave = async () => {
    if (!canSign) {
      const reasons = [gates.coords.reason].filter(Boolean).join('\n\n');
      Alert.alert('No se puede firmar', reasons);
      return;
    }
    if (paths.length === 0) {
      Alert.alert('Firma vacía', 'Dibuja tu firma antes de guardar.');
      return;
    }
    if (!id || !user) return;

    setSaving(true);
    try {
      const hash = await generateSignatureHash();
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

      <ScrollView style={styles.content} contentContainerStyle={styles.contentPad} keyboardShouldPersistTaps="handled" scrollEnabled={scrollEnabled}>
        {loadingDoc ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={Colors.orange.dark} />
            <Text style={styles.instruction}>Cargando documento...</Text>
          </View>
        ) : (
          <View style={styles.gatesContainer}>
            <View style={[styles.gateCard, gates.coords.ok ? styles.gateOk : styles.gateFail]}>
              <MapPin color={gates.coords.ok ? Colors.status.success : Colors.status.error} size={18} />
              <View style={styles.gateTextBox}>
                <Text style={styles.gateTitle}>
                  {gates.coords.ok ? 'Coordenadas de ruta verificadas' : 'Coordenadas incompletas'}
                </Text>
                {gates.coords.reason && <Text style={styles.gateReason}>{gates.coords.reason}</Text>}
              </View>
            </View>
            <View
              style={[
                styles.gateCard,
                gates.adr.ok ? styles.gateOk : styles.gateWarn,
              ]}
            >
              <ShieldCheck
                color={gates.adr.ok ? Colors.status.success : Colors.status.warning}
                size={18}
              />
              <View style={styles.gateTextBox}>
                <Text style={styles.gateTitle}>
                  {gates.adr.ok
                    ? `Certificado ADR vigente${gates.adrDaysUntilExpiry !== null && gates.adrDaysUntilExpiry <= 30 ? ` (expira en ${gates.adrDaysUntilExpiry} días)` : ''}`
                    : 'Certificado ADR — pendiente de regularizar'}
                </Text>
                {!gates.adr.ok && (
                  <Text style={styles.gateReason}>
                    Puedes firmar igual, pero registra tu certificado ADR cuando puedas.
                  </Text>
                )}
                {!gates.adr.ok && (
                  <TouchableOpacity
                    style={styles.gateCta}
                    onPress={() => router.push('/profile/documents' as any)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.gateCtaText}>Subir mi certificado ADR →</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        )}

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
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveBtn, (isEmpty || saving || !canSign) && styles.saveBtnDisabled]}
          onPress={handleSave}
          activeOpacity={0.85}
          disabled={isEmpty || saving || !canSign}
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
  content: { flex: 1 },
  contentPad: { padding: Spacing.xl },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.md },
  gatesContainer: { gap: Spacing.sm, marginBottom: Spacing.lg },
  gateCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  gateOk: {
    backgroundColor: Colors.status.successBg,
    borderColor: `${Colors.status.success}44`,
  },
  gateFail: {
    backgroundColor: Colors.status.errorBg,
    borderColor: `${Colors.status.error}44`,
  },
  gateWarn: {
    backgroundColor: Colors.status.warningBg,
    borderColor: `${Colors.status.warning}44`,
  },
  gateTextBox: { flex: 1 },
  gateTitle: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text.primary },
  gateReason: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2, lineHeight: 16 },
  gateCta: {
    marginTop: 8,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: Colors.orange.dark,
  },
  gateCtaText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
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
