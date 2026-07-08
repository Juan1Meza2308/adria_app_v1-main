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
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ChevronLeft,
  CircleCheck,
  TriangleAlert,
  Circle as XCircle,
  RefreshCw,
  Camera,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import {
  analyzeSignagePhoto,
  buildExpectedSignage,
  statusFromScore,
} from '../../services/signageService';
import { useRouteStore } from '../../store/routeStore';
import { useSignageDraftStore } from '../../store/signageDraftStore';
import {
  SignagePosition,
  SignagePhotoOutcome,
  SIGNAGE_POSITIONS,
} from '../../types/signage';
import { SignageStatus } from '../../types/route';

const POSITION_LABELS: Record<SignagePosition, string> = {
  front: 'Frontal',
  rear: 'Trasero',
  left_side: 'Lateral izquierdo',
  right_side: 'Lateral derecho',
};

const PANEL_TYPE_LABELS: Record<string, string> = {
  numbered: 'Panel numerado',
  plain: 'Panel naranja liso',
  none: 'Sin panel',
};

function statusConfig(status: SignageStatus) {
  if (status === 'compliant') {
    return {
      color: Colors.status.success,
      bg: Colors.status.successBg,
      border: Colors.status.successBorder,
      icon: <CircleCheck color={Colors.status.success} size={40} strokeWidth={1.5} />,
      label: 'Conforme',
    };
  }
  if (status === 'warning') {
    return {
      color: Colors.status.warning,
      bg: Colors.status.warningBg,
      border: Colors.status.warningBorder,
      icon: <TriangleAlert color={Colors.status.warning} size={40} strokeWidth={1.5} />,
      label: 'Advertencia',
    };
  }
  return {
    color: Colors.status.error,
    bg: Colors.status.errorBg,
    border: Colors.status.errorBorder,
    icon: <XCircle color={Colors.status.error} size={40} strokeWidth={1.5} />,
    label: 'No conforme',
  };
}

export default function SignageResultScreen() {
  const router = useRouter();
  const { routeId } = useLocalSearchParams<{ routeId: string }>();
  const { updateSignageResult } = useRouteStore();
  const { photos, reset } = useSignageDraftStore();

  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<SignagePhotoOutcome[]>([]);
  const [avgScore, setAvgScore] = useState(0);

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async () => {
    setLoading(true);
    setError(null);
    setProgress(0);
    setOutcomes([]);

    const captured = SIGNAGE_POSITIONS.filter((p) => !!photos[p]);
    if (captured.length === 0) {
      setError('No hay fotos para analizar. Vuelve a capturarlas.');
      setLoading(false);
      return;
    }

    // 'standalone' es el routeId que usa la app cuando no hay ruta activa.
    // En ese caso enviamos un objeto de señalización esperada vacío al backend
    // (el backend lo tolera y hace un análisis genérico sin UN ni clases).
    const effectiveRouteId = routeId && routeId !== 'standalone' ? routeId : '';

    try {
      const expected = await buildExpectedSignage(effectiveRouteId);
      const collected: SignagePhotoOutcome[] = [];
      let done = 0;
      for (const position of captured) {
        const base64 = photos[position]!;
        const result = await analyzeSignagePhoto(base64, position, expected);
        collected.push({ position, result });
        done += 1;
        setProgress(done);
      }

      const scores = collected.map((o) => o.result.complianceScore ?? 0);
      const avg = scores.length
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : 0;

      setOutcomes(collected);
      setAvgScore(avg);

      if (effectiveRouteId) {
        updateSignageResult(effectiveRouteId, statusFromScore(avg), avg);
      }
    } catch (e: any) {
      // El mensaje del backend viene en e.message para errores de Cloud Functions.
      // Para errores de red viene en e.details o e.code.
      const msg =
        e?.message ??
        e?.details ??
        'Error al analizar las imágenes. Revisa tu conexión e inténtalo de nuevo.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleRetake = () => {
    reset();
    router.replace({ pathname: '/signage/camera', params: { routeId: routeId ?? 'standalone' } });
  };

  const handleFinish = () => {
    reset();
    router.back();
  };

  const status = statusFromScore(avgScore);
  const cfg = statusConfig(status);

  // Irregularidades fusionadas con su posición
  const mergedIrregularities = outcomes.flatMap((o) =>
    (o.result.irregularities ?? []).map((text) => ({
      position: o.position,
      text,
    })),
  );
  const recommendations = Array.from(
    new Set(
      outcomes
        .map((o) => o.result.recommendations?.trim())
        .filter((r): r is string => !!r),
    ),
  );

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color={Colors.text.primary} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Resultado validación</Text>
        </View>
      </SafeAreaView>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {loading && (
          <View style={styles.loadingBlock}>
            <ActivityIndicator color={Colors.orange.dark} size="large" />
            <Text style={styles.loadingTitle}>Analizando con IA… ({progress}/{SIGNAGE_POSITIONS.filter((p) => !!photos[p]).length})</Text>
            <Text style={styles.loadingSub}>
              Gemini está verificando el cumplimiento ADR 5.3 de cada foto.{'\n'}Esto puede tardar unos segundos.
            </Text>
          </View>
        )}

        {!loading && error && (
          <View style={styles.errorBlock}>
            <XCircle color={Colors.status.error} size={48} strokeWidth={1.5} />
            <Text style={styles.errorTitle}>Error al analizar</Text>
            <Text style={styles.errorSub}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={run} activeOpacity={0.85}>
              <RefreshCw color="#fff" size={16} />
              <Text style={styles.retryBtnText}>Reintentar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.retakeBtn} onPress={handleRetake} activeOpacity={0.85}>
              <Camera color={Colors.orange.dark} size={16} />
              <Text style={styles.retakeBtnText}>Nuevas fotos</Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && !error && outcomes.length > 0 && (
          <>
            <View style={[styles.scoreCard, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
              {cfg.icon}
              <Text style={[styles.scoreLabel, { color: cfg.color }]}>{cfg.label}</Text>
              <Text style={[styles.scoreNumber, { color: cfg.color }]}>{avgScore}</Text>
              <Text style={[styles.scoreUnit, { color: cfg.color }]}>/ 100 · promedio de {outcomes.length} fotos</Text>
            </View>

            {recommendations.length > 0 && (
              <View style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>Recomendaciones</Text>
                {recommendations.map((r, i) => (
                  <Text key={i} style={styles.summaryText}>• {r}</Text>
                ))}
              </View>
            )}

            {mergedIrregularities.length > 0 && (
              <View style={styles.issuesCard}>
                <Text style={styles.issuesTitle}>
                  Irregularidades detectadas ({mergedIrregularities.length})
                </Text>
                <View style={styles.issuesList}>
                  {mergedIrregularities.map((it, i) => (
                    <View key={i} style={styles.issueRow}>
                      <View style={styles.issueBadge}>
                        <Text style={styles.issueBadgeText}>{POSITION_LABELS[it.position]}</Text>
                      </View>
                      <Text style={styles.issueDesc}>{it.text}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Detalle por foto */}
            <View style={styles.byPhotoBlock}>
              <Text style={styles.byPhotoTitle}>Detalle por foto</Text>
              {outcomes.map((o) => {
                const s = statusFromScore(o.result.complianceScore ?? 0);
                const c = statusConfig(s);
                return (
                  <View key={o.position} style={styles.photoCard}>
                    <View style={styles.photoHeader}>
                      <Text style={styles.photoPosition}>{POSITION_LABELS[o.position]}</Text>
                      <View style={[styles.photoScorePill, { backgroundColor: c.bg }]}>
                        <Text style={[styles.photoScoreText, { color: c.color }]}>
                          {o.result.complianceScore}/100
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.photoMeta}>
                      {PANEL_TYPE_LABELS[o.result.detectedPanelType] ?? o.result.detectedPanelType}
                      {o.result.detectedPlate ? ` · Matrícula ${o.result.detectedPlate}` : ''}
                    </Text>
                    {o.result.detectedLabels.length > 0 && (
                      <View style={styles.chipsRow}>
                        {o.result.detectedLabels.map((l, i) => (
                          <View key={i} style={styles.chip}>
                            <Text style={styles.chipText}>{l}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            <View style={styles.actions}>
              <TouchableOpacity style={styles.retakeActionBtn} onPress={handleRetake} activeOpacity={0.85}>
                <Camera color={Colors.orange.dark} size={16} />
                <Text style={styles.retakeActionText}>Repetir fotos</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.nextBtn} onPress={handleFinish} activeOpacity={0.85}>
                <Text style={styles.nextBtnText}>Finalizar</Text>
              </TouchableOpacity>
            </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  backBtn: { padding: Spacing.xs },
  headerTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    flex: 1,
  },
  scroll: { flex: 1 },
  scrollContent: {
    padding: Spacing.base,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.md,
  },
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
    borderRadius: Radius.xl, borderWidth: 1.5, padding: Spacing.xl,
    alignItems: 'center', gap: Spacing.sm,
  },
  scoreLabel: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, marginTop: Spacing.xs },
  scoreNumber: { fontSize: 56, fontWeight: FontWeight.bold, lineHeight: 64 },
  scoreUnit: { fontSize: FontSize.sm, fontWeight: FontWeight.medium, opacity: 0.8 },
  summaryCard: {
    backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl,
    padding: Spacing.base, gap: Spacing.xs, ...Shadow.sm,
  },
  summaryTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary },
  summaryText: { fontSize: FontSize.base, color: Colors.text.secondary, lineHeight: 22 },
  issuesCard: {
    backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl,
    padding: Spacing.base, gap: Spacing.sm, ...Shadow.sm,
  },
  issuesTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary },
  issuesList: { gap: Spacing.sm },
  issueRow: {
    flexDirection: 'row', gap: Spacing.sm, borderRadius: Radius.lg,
    padding: Spacing.sm, alignItems: 'flex-start', backgroundColor: Colors.status.warningBg,
  },
  issueBadge: {
    borderRadius: Radius.sm, paddingHorizontal: 6, paddingVertical: 2,
    flexShrink: 0, marginTop: 2, backgroundColor: Colors.status.warning,
  },
  issueBadgeText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  issueDesc: { flex: 1, fontSize: FontSize.sm, color: Colors.text.primary, lineHeight: 18 },
  byPhotoBlock: { gap: Spacing.sm },
  byPhotoTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary },
  photoCard: {
    backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl,
    padding: Spacing.base, gap: Spacing.xs, ...Shadow.sm,
  },
  photoHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  photoPosition: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.text.primary },
  photoScorePill: { borderRadius: Radius.full, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  photoScoreText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  photoMeta: { fontSize: FontSize.xs, color: Colors.text.tertiary },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  chip: {
    backgroundColor: Colors.background.beige, borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm, paddingVertical: 2,
  },
  chipText: { fontSize: FontSize.xs, color: Colors.text.secondary, fontWeight: FontWeight.semibold },
  actions: { gap: Spacing.sm, marginTop: Spacing.sm },
  retakeActionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    borderRadius: Radius.xl, paddingVertical: Spacing.md, borderWidth: 1.5,
    borderColor: Colors.orange.dark, backgroundColor: Colors.background.peach,
  },
  retakeActionText: { color: Colors.orange.dark, fontWeight: FontWeight.bold, fontSize: FontSize.base },
  nextBtn: {
    backgroundColor: Colors.orange.dark, borderRadius: Radius.xl,
    paddingVertical: Spacing.md, alignItems: 'center', justifyContent: 'center',
  },
  nextBtnText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.base },
});
