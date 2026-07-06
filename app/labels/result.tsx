import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Circle as XCircle, RefreshCw, Camera, Tags, CheckCircle, AlertTriangle } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { cloudFunctions } from '../../lib/firebase';
import { useLabelsDraftStore } from '../../store/labelsDraftStore';
import ADRHazardLabel from '../../components/ADRHazardLabel';

const analyzeSignageFn = cloudFunctions.httpsCallable('analyzeSignagePhoto', { timeout: 90000 });

interface SignageResult {
  detectedPlate: string | null;
  detectedPanelNumbers: string[];
  detectedLabels: string[];
  detectedPanelType: 'numbered' | 'plain' | 'none';
  complianceScore: number;
  irregularities: string[];
  recommendations: string;
}

export default function LabelsResultScreen() {
  const router = useRouter();
  const { imageBase64, position, expectedSignage, reset } = useLabelsDraftStore();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SignageResult | null>(null);

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async () => {
    setLoading(true);
    setError(null);
    if (!imageBase64) {
      setError('No hay imagen para analizar. Vuelve a tomar la foto.');
      setLoading(false);
      return;
    }
    try {
      const res = await analyzeSignageFn({
        imageBase64,
        mimeType: 'image/jpeg',
        position: position ?? 'rear',
        expectedSignage: expectedSignage ?? { unNumbers: [], classes: [], isCisterna: false },
      });
      setResult(res.data as SignageResult);
    } catch (e: any) {
      setError(e?.message ?? 'Error al analizar la señalización');
    } finally {
      setLoading(false);
    }
  };

  const handleRetake = () => {
    reset();
    router.replace('/labels/camera');
  };

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color={Colors.text.primary} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Etiquetas requeridas</Text>
        </View>
      </SafeAreaView>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {loading && (
          <View style={styles.loadingBlock}>
            <ActivityIndicator color={Colors.orange.dark} size="large" />
            <Text style={styles.loadingTitle}>Analizando señalización…</Text>
            <Text style={styles.loadingSub}>
              Verificando paneles naranja, etiquetas ADR y cumplimiento normativo.
            </Text>
          </View>
        )}

        {!loading && error && (
          <View style={styles.errorBlock}>
            <XCircle color={Colors.status.error} size={48} strokeWidth={1.5} />
            <Text style={styles.errorTitle}>No se pudo procesar</Text>
            <Text style={styles.errorSub}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={run} activeOpacity={0.85}>
              <RefreshCw color="#fff" size={16} />
              <Text style={styles.retryBtnText}>Reintentar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.retakeBtn} onPress={handleRetake} activeOpacity={0.85}>
              <Camera color={Colors.orange.dark} size={16} />
              <Text style={styles.retakeBtnText}>Nueva foto</Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && !error && result && (
          <>
            {/* Score de cumplimiento */}
            <View style={[styles.scoreCard, result.complianceScore >= 80 ? styles.scoreGood : result.complianceScore >= 50 ? styles.scoreWarn : styles.scoreBad]}>
              {result.complianceScore >= 80
                ? <CheckCircle color={Colors.status.success} size={32} />
                : <AlertTriangle color={result.complianceScore >= 50 ? Colors.status.warning : Colors.status.error} size={32} />}
              <View style={{ flex: 1 }}>
                <Text style={styles.scoreTitle}>Cumplimiento: {result.complianceScore}%</Text>
                <Text style={styles.scoreSub}>
                  {result.complianceScore >= 80 ? 'Señalización correcta' :
                    result.complianceScore >= 50 ? 'Señalización parcial — revisa las incidencias' :
                      'Señalización insuficiente — no apto para circular'}
                </Text>
              </View>
            </View>

            {/* Paneles detectados */}
            {result.detectedPanelNumbers.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>Paneles naranja detectados</Text>
                <Text style={styles.detectedText}>{result.detectedPanelNumbers.join(' · ')}</Text>
              </View>
            )}

            {/* Etiquetas (rombos) detectadas */}
            {result.detectedLabels.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>Etiquetas ADR detectadas</Text>
                <View style={styles.labelsRow}>
                  {result.detectedLabels.map((code, idx) => (
                    <ADRHazardLabel key={`${code}-${idx}`} code={code} size="md" showName />
                  ))}
                </View>
              </View>
            )}

            {/* Matrícula */}
            {!!result.detectedPlate && (
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>Matrícula detectada</Text>
                <Text style={styles.plateText}>{result.detectedPlate}</Text>
              </View>
            )}

            {/* Irregularidades */}
            {result.irregularities.length > 0 && (
              <View style={[styles.card, styles.irregCard]}>
                <Text style={[styles.sectionLabel, { color: Colors.status.error }]}>Incidencias detectadas</Text>
                {result.irregularities.map((irr, i) => (
                  <Text key={i} style={styles.irregItem}>• {irr}</Text>
                ))}
              </View>
            )}

            {/* Recomendaciones */}
            {!!result.recommendations && (
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>Recomendaciones</Text>
                <Text style={styles.recText}>{result.recommendations}</Text>
              </View>
            )}

            <TouchableOpacity style={styles.retakeActionBtn} onPress={handleRetake} activeOpacity={0.85}>
              <Camera color={Colors.orange.dark} size={16} />
              <Text style={styles.retakeActionText}>Analizar otra foto</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  safeHeader: {
    backgroundColor: Colors.background.cream,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
    ...Shadow.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, gap: Spacing.sm },
  backBtn: { padding: Spacing.xs },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary, flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { padding: Spacing.base, paddingBottom: Spacing['4xl'], gap: Spacing.md },
  loadingBlock: { alignItems: 'center', paddingVertical: Spacing['4xl'], gap: Spacing.base },
  loadingTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary },
  loadingSub: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  errorBlock: { alignItems: 'center', paddingVertical: Spacing['4xl'], gap: Spacing.base },
  errorTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary },
  errorSub: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  retryBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.status.error, borderRadius: Radius.xl,
    paddingHorizontal: Spacing['2xl'], paddingVertical: Spacing.md, marginTop: Spacing.sm,
  },
  retryBtnText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.base },
  retakeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    borderRadius: Radius.xl, paddingHorizontal: Spacing['2xl'], paddingVertical: Spacing.md,
    borderWidth: 1.5, borderColor: Colors.orange.dark,
  },
  retakeBtnText: { color: Colors.orange.dark, fontWeight: FontWeight.bold, fontSize: FontSize.base },
  scoreCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.base, ...Shadow.sm,
  },
  scoreGood: { backgroundColor: Colors.status.successBg, borderWidth: 1, borderColor: Colors.status.successBorder },
  scoreWarn: { backgroundColor: Colors.status.warningBg, borderWidth: 1, borderColor: Colors.status.warningBorder },
  scoreBad: { backgroundColor: Colors.status.errorBg, borderWidth: 1, borderColor: Colors.status.errorBorder },
  scoreTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  scoreSub: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2 },
  card: {
    backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl,
    padding: Spacing.base, gap: Spacing.sm, ...Shadow.sm,
  },
  irregCard: { borderWidth: 1, borderColor: Colors.status.errorBorder, backgroundColor: Colors.status.errorBg },
  sectionLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.text.secondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  detectedText: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  plateText: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary, letterSpacing: 2 },
  irregItem: { fontSize: FontSize.sm, color: Colors.status.error, lineHeight: 20 },
  recText: { fontSize: FontSize.sm, color: Colors.text.secondary, lineHeight: 20 },
  labelsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.base, justifyContent: 'center' },
  retakeActionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    borderRadius: Radius.xl, paddingVertical: Spacing.md, borderWidth: 1.5,
    borderColor: Colors.orange.dark, backgroundColor: Colors.background.peach, marginTop: Spacing.sm,
  },
  retakeActionText: { color: Colors.orange.dark, fontWeight: FontWeight.bold, fontSize: FontSize.base },
});
