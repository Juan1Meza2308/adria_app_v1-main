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
import { ChevronLeft, CircleCheck, TriangleAlert, Circle as XCircle, Shield, RefreshCw, Camera, ChevronDown, ChevronUp } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { analyzeSignageWithGemini, saveSignageValidation } from '../../services/signageService';
import { useRouteStore } from '../../store/routeStore';
import { useAuthStore } from '../../store/authStore';
import {
  GeminiSignageResponse,
  SignageIssue,
  SignagePosition,
  ValidationResult,
} from '../../types/signage';

const POSITION_LABELS: Record<SignagePosition, string> = {
  front: 'Frontal',
  rear: 'Trasero',
  left_side: 'Lateral izquierdo',
  right_side: 'Lateral derecho',
};

const SEVERITY_LABELS = {
  critical: 'Crítico',
  major: 'Mayor',
  minor: 'Menor',
};

const SEVERITY_COLORS = {
  critical: Colors.status.error,
  major: Colors.status.warning,
  minor: Colors.status.info,
};

const SEVERITY_BG = {
  critical: Colors.status.errorBg,
  major: Colors.status.warningBg,
  minor: Colors.status.infoBg,
};

function ResultConfig(result: ValidationResult) {
  if (result === 'passed') {
    return {
      color: Colors.status.success,
      bg: Colors.status.successBg,
      border: Colors.status.successBorder,
      icon: <CircleCheck color={Colors.status.success} size={40} strokeWidth={1.5} />,
      label: 'Conforme',
      signageStatus: 'compliant' as const,
    };
  }
  if (result === 'warning') {
    return {
      color: Colors.status.warning,
      bg: Colors.status.warningBg,
      border: Colors.status.warningBorder,
      icon: <TriangleAlert color={Colors.status.warning} size={40} strokeWidth={1.5} />,
      label: 'Advertencia',
      signageStatus: 'warning' as const,
    };
  }
  return {
    color: Colors.status.error,
    bg: Colors.status.errorBg,
    border: Colors.status.errorBorder,
    icon: <XCircle color={Colors.status.error} size={40} strokeWidth={1.5} />,
    label: 'No conforme',
    signageStatus: 'non_compliant' as const,
  };
}

function IssueRow({ issue }: { issue: SignageIssue }) {
  return (
    <View style={[styles.issueRow, { backgroundColor: SEVERITY_BG[issue.severity] }]}>
      <View style={[styles.severityBadge, { backgroundColor: SEVERITY_COLORS[issue.severity] }]}>
        <Text style={styles.severityText}>{SEVERITY_LABELS[issue.severity]}</Text>
      </View>
      <View style={styles.issueContent}>
        <Text style={styles.issuePosition}>{POSITION_LABELS[issue.position]}</Text>
        <Text style={styles.issueDesc}>{issue.description}</Text>
      </View>
    </View>
  );
}

function PositionsPanel({ positions }: { positions: GeminiSignageResponse['positions_analyzed'] }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.positionsCard}>
      <TouchableOpacity style={styles.positionsHeader} onPress={() => setOpen(!open)} activeOpacity={0.8}>
        <Shield color={Colors.orange.dark} size={18} />
        <Text style={styles.positionsTitle}>Posiciones analizadas</Text>
        {open ? (
          <ChevronUp color={Colors.text.tertiary} size={18} />
        ) : (
          <ChevronDown color={Colors.text.tertiary} size={18} />
        )}
      </TouchableOpacity>
      {open && (
        <View style={styles.positionsList}>
          {positions.map((p, i) => (
            <View key={i} style={styles.positionRow}>
              <View style={[
                styles.positionDot,
                { backgroundColor: p.compliant ? Colors.status.success : p.detected ? Colors.status.warning : Colors.status.neutral }
              ]} />
              <View style={styles.positionInfo}>
                <Text style={styles.positionLabel}>{POSITION_LABELS[p.position as SignagePosition]}</Text>
                {p.issues.length > 0 && (
                  <Text style={styles.positionIssues}>{p.issues.join(' · ')}</Text>
                )}
              </View>
              <Text style={[
                styles.positionStatus,
                { color: p.compliant ? Colors.status.success : p.detected ? Colors.status.warning : Colors.status.neutral }
              ]}>
                {p.compliant ? 'OK' : p.detected ? 'Revisar' : 'No detectado'}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export default function SignageResultScreen() {
  const router = useRouter();
  const { routeId, position, imageBase64 } = useLocalSearchParams<{
    routeId: string;
    position: SignagePosition;
    imageBase64: string;
  }>();
  const { updateSignageResult } = useRouteStore();
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeminiSignageResponse | null>(null);
  const [saved, setSaved] = useState(false);

  const currentPosition: SignagePosition = (position as SignagePosition) ?? 'rear';

  useEffect(() => {
    run();
  }, []);

  const run = async () => {
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const geminiResult = await analyzeSignageWithGemini(imageBase64, currentPosition);
      setResult(geminiResult);

      if (routeId && user?.id) {
        await saveSignageValidation(routeId, user.id, currentPosition, geminiResult);
        const cfg = ResultConfig(geminiResult.result);
        updateSignageResult(routeId, cfg.signageStatus, geminiResult.score);
        setSaved(true);
      }
    } catch (e: any) {
      setError(e?.message ?? 'Error al analizar la imagen');
    } finally {
      setLoading(false);
    }
  };

  const handleRetake = () => {
    router.replace({
      pathname: '/signage/camera',
      params: { routeId, position: currentPosition },
    });
  };

  const handleNextPosition = () => {
    const order: SignagePosition[] = ['front', 'rear', 'left_side', 'right_side'];
    const idx = order.indexOf(currentPosition);
    const next = order[idx + 1];
    if (next) {
      router.replace({
        pathname: '/signage/camera',
        params: { routeId, position: next },
      });
    } else {
      router.back();
      router.back();
    }
  };

  const cfg = result ? ResultConfig(result.result) : null;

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
            <Text style={styles.loadingTitle}>Analizando con IA...</Text>
            <Text style={styles.loadingSub}>
              Gemini está verificando el cumplimiento ADR 5.3.{'\n'}Esto puede tardar unos segundos.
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
              <Text style={styles.retakeBtnText}>Nueva foto</Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && result && cfg && (
          <>
            <View style={[styles.scoreCard, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
              {cfg.icon}
              <Text style={[styles.scoreLabel, { color: cfg.color }]}>{cfg.label}</Text>
              <Text style={[styles.scoreNumber, { color: cfg.color }]}>{result.score}</Text>
              <Text style={[styles.scoreUnit, { color: cfg.color }]}>/ 100</Text>
              {result.adr_class_detected && (
                <View style={[styles.adrBadge, { borderColor: cfg.color }]}>
                  <Text style={[styles.adrBadgeText, { color: cfg.color }]}>
                    Clase ADR {result.adr_class_detected}
                    {result.un_number_detected ? ` · UN ${result.un_number_detected}` : ''}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Resumen</Text>
              <Text style={styles.summaryText}>{result.summary}</Text>
              <View style={styles.metaRow}>
                <View style={styles.metaPill}>
                  <Text style={styles.metaPillLabel}>Posición</Text>
                  <Text style={styles.metaPillValue}>{POSITION_LABELS[currentPosition]}</Text>
                </View>
                <View style={styles.metaPill}>
                  <Text style={styles.metaPillLabel}>Vehículo</Text>
                  <Text style={styles.metaPillValue}>
                    {result.vehicle_type === 'cisterna' ? 'Cisterna' : 'Carga general'}
                  </Text>
                </View>
              </View>
            </View>

            {result.issues.length > 0 && (
              <View style={styles.issuesCard}>
                <Text style={styles.issuesTitle}>
                  Irregularidades detectadas ({result.issues.length})
                </Text>
                <View style={styles.issuesList}>
                  {result.issues.map((issue, i) => (
                    <IssueRow key={i} issue={issue} />
                  ))}
                </View>
              </View>
            )}

            {result.positions_analyzed.length > 0 && (
              <PositionsPanel positions={result.positions_analyzed} />
            )}

            <View style={styles.actions}>
              <TouchableOpacity style={styles.retakeActionBtn} onPress={handleRetake} activeOpacity={0.85}>
                <Camera color={Colors.orange.dark} size={16} />
                <Text style={styles.retakeActionText}>Repetir foto</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.nextBtn} onPress={handleNextPosition} activeOpacity={0.85}>
                <Text style={styles.nextBtnText}>
                  {['front', 'rear', 'left_side'].includes(currentPosition)
                    ? 'Siguiente posición'
                    : 'Finalizar validación'}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background.cream,
  },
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
  backBtn: {
    padding: Spacing.xs,
  },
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
  loadingBlock: {
    alignItems: 'center',
    paddingVertical: Spacing['4xl'],
    gap: Spacing.base,
  },
  loadingTitle: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  loadingSub: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  errorBlock: {
    alignItems: 'center',
    paddingVertical: Spacing['4xl'],
    gap: Spacing.base,
  },
  errorTitle: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  errorSub: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.status.error,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing.md,
    marginTop: Spacing.sm,
  },
  retryBtnText: {
    color: '#fff',
    fontWeight: FontWeight.bold,
    fontSize: FontSize.base,
  },
  retakeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.orange.dark,
  },
  retakeBtnText: {
    color: Colors.orange.dark,
    fontWeight: FontWeight.bold,
    fontSize: FontSize.base,
  },
  scoreCard: {
    borderRadius: Radius.xl,
    borderWidth: 1.5,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  scoreLabel: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    marginTop: Spacing.xs,
  },
  scoreNumber: {
    fontSize: 56,
    fontWeight: FontWeight.bold,
    lineHeight: 64,
  },
  scoreUnit: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.medium,
    opacity: 0.7,
    marginTop: -Spacing.sm,
  },
  adrBadge: {
    borderWidth: 1.5,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: 4,
    marginTop: Spacing.xs,
  },
  adrBadgeText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  summaryCard: {
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    ...Shadow.sm,
  },
  summaryTitle: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  summaryText: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    lineHeight: 22,
  },
  metaRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  metaPill: {
    flex: 1,
    backgroundColor: Colors.background.beige,
    borderRadius: Radius.lg,
    padding: Spacing.sm,
    gap: 2,
  },
  metaPillLabel: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    fontWeight: FontWeight.medium,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  metaPillValue: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
  },
  issuesCard: {
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    ...Shadow.sm,
  },
  issuesTitle: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  issuesList: {
    gap: Spacing.sm,
  },
  issueRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    borderRadius: Radius.lg,
    padding: Spacing.sm,
    alignItems: 'flex-start',
  },
  severityBadge: {
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    flexShrink: 0,
    marginTop: 2,
  },
  severityText: {
    color: '#fff',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  issueContent: {
    flex: 1,
    gap: 2,
  },
  issuePosition: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
    color: Colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  issueDesc: {
    fontSize: FontSize.sm,
    color: Colors.text.primary,
    lineHeight: 18,
  },
  positionsCard: {
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    ...Shadow.sm,
  },
  positionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.base,
  },
  positionsTitle: {
    flex: 1,
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  positionsList: {
    borderTopWidth: 1,
    borderTopColor: Colors.border.light,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
  },
  positionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  positionDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    flexShrink: 0,
  },
  positionInfo: {
    flex: 1,
    gap: 2,
  },
  positionLabel: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
  },
  positionIssues: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    lineHeight: 16,
  },
  positionStatus: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    flexShrink: 0,
  },
  actions: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  retakeActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.xl,
    paddingVertical: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.orange.dark,
    backgroundColor: Colors.background.peach,
  },
  retakeActionText: {
    color: Colors.orange.dark,
    fontWeight: FontWeight.bold,
    fontSize: FontSize.base,
  },
  nextBtn: {
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.xl,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnText: {
    color: '#fff',
    fontWeight: FontWeight.bold,
    fontSize: FontSize.base,
  },
});
