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
import { ChevronLeft, Circle as XCircle, RefreshCw, Camera, Tags } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { cloudFunctions } from '../../lib/firebase';
import { unMaterialsService } from '../../services/unMaterialsService';
import { useLabelsDraftStore } from '../../store/labelsDraftStore';
import ADRHazardLabel from '../../components/ADRHazardLabel';

const extractDocumentFn = cloudFunctions.httpsCallable('extractDocumentData');

interface ResolvedGood {
  unNumber: string;
  name: string;
  classDivision: string;
  labels: string[];
  isMarinePollutant: boolean;
}

export default function LabelsResultScreen() {
  const router = useRouter();
  const { imageBase64, reset } = useLabelsDraftStore();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [goods, setGoods] = useState<ResolvedGood[]>([]);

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
      const result = await extractDocumentFn({
        imageBase64List: [imageBase64],
        mimeType: 'image/jpeg',
      });
      const raw = result.data as { dangerousGoods?: any[] };
      const resolved: ResolvedGood[] = (raw.dangerousGoods ?? []).map((g) => {
        const un = String(g.unNumber ?? '').replace(/^UN\s*/i, '').trim();
        const material = un ? unMaterialsService.getByUN(un) : null;
        const cls = g.classDivision || material?.class || '';
        const labels =
          material?.labels && material.labels.length > 0
            ? material.labels
            : cls
              ? [cls]
              : [];
        return {
          unNumber: un,
          name: g.properShippingName || material?.name || '',
          classDivision: cls,
          labels,
          isMarinePollutant: material?.isMarinePollutant ?? false,
        };
      });
      setGoods(resolved);
    } catch (e: any) {
      setError(e?.message ?? 'Error al leer la carta de porte');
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
            <Text style={styles.loadingTitle}>Leyendo la carta de porte…</Text>
            <Text style={styles.loadingSub}>
              Identificando los números ONU y sus etiquetas ADR.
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

        {!loading && !error && (
          <>
            {goods.length === 0 ? (
              <View style={styles.emptyBlock}>
                <Tags color={Colors.text.tertiary} size={40} strokeWidth={1.5} />
                <Text style={styles.emptyTitle}>No se detectaron mercancías</Text>
                <Text style={styles.emptySub}>
                  Asegúrate de que la carta de porte y sus números ONU se vean con claridad.
                </Text>
                <TouchableOpacity style={styles.retakeBtn} onPress={handleRetake} activeOpacity={0.85}>
                  <Camera color={Colors.orange.dark} size={16} />
                  <Text style={styles.retakeBtnText}>Nueva foto</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <Text style={styles.intro}>
                  {goods.length} mercancía{goods.length > 1 ? 's' : ''} detectada
                  {goods.length > 1 ? 's' : ''}. Etiquetas adhesivas necesarias por Nº ONU:
                </Text>

                {goods.map((g, i) => (
                  <View key={`${g.unNumber}-${i}`} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.unText}>UN {g.unNumber || '—'}</Text>
                        {!!g.name && <Text style={styles.nameText}>{g.name}</Text>}
                      </View>
                      <View style={styles.countPill}>
                        <Text style={styles.countPillText}>
                          {g.labels.length} etiqueta{g.labels.length === 1 ? '' : 's'}
                        </Text>
                      </View>
                    </View>

                    {g.isMarinePollutant && (
                      <View style={styles.marineBadge}>
                        <Text style={styles.marineBadgeText}>CONTAMINANTE DEL MAR</Text>
                      </View>
                    )}

                    <View style={styles.labelsRow}>
                      {g.labels.map((code, idx) => (
                        <ADRHazardLabel key={`${code}-${idx}`} code={code} size="md" showName />
                      ))}
                    </View>
                  </View>
                ))}

                <TouchableOpacity style={styles.retakeActionBtn} onPress={handleRetake} activeOpacity={0.85}>
                  <Camera color={Colors.orange.dark} size={16} />
                  <Text style={styles.retakeActionText}>Analizar otra carta</Text>
                </TouchableOpacity>
              </>
            )}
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
  emptyBlock: { alignItems: 'center', paddingVertical: Spacing['4xl'], gap: Spacing.base },
  emptyTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  emptySub: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  intro: { fontSize: FontSize.base, color: Colors.text.secondary, lineHeight: 22 },
  card: {
    backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl,
    padding: Spacing.base, gap: Spacing.md, ...Shadow.sm,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  unText: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  nameText: { fontSize: FontSize.sm, color: Colors.text.secondary },
  countPill: { backgroundColor: Colors.background.beige, borderRadius: Radius.full, paddingHorizontal: Spacing.sm, paddingVertical: 3 },
  countPillText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: Colors.text.secondary },
  marineBadge: {
    alignSelf: 'flex-start', backgroundColor: '#DBEAFE', borderRadius: Radius.md,
    paddingHorizontal: Spacing.sm, paddingVertical: 4,
  },
  marineBadgeText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: '#1E40AF' },
  labelsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.base, justifyContent: 'center' },
  retakeActionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    borderRadius: Radius.xl, paddingVertical: Spacing.md, borderWidth: 1.5,
    borderColor: Colors.orange.dark, backgroundColor: Colors.background.peach, marginTop: Spacing.sm,
  },
  retakeActionText: { color: Colors.orange.dark, fontWeight: FontWeight.bold, fontSize: FontSize.base },
});
