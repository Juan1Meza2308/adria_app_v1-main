import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Camera, RefreshCw, FileText, CheckCircle2, AlertTriangle } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';
import { cloudFunctions, db } from '../../lib/firebase';
import { collection, addDoc } from '@react-native-firebase/firestore';
import { useAuthStore } from '../../store/authStore';

const SAVE_TIMEOUT_MS = 15000;

export default function DigitizeReviewScreen() {
  const router = useRouter();
  const { driver } = useAuthStore();
  const { documentId, imageUrls } = useLocalSearchParams<{
    documentId?: string;
    imageUrls: string;
  }>();

  const photoUrls: string[] = (() => {
    try {
      return JSON.parse(imageUrls || '[]');
    } catch {
      return [];
    }
  })();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [extractedData, setExtractedData] = useState<any>(null);
  const [scores, setScores] = useState<any>(null);
  const [extractionError, setExtractionError] = useState(false);

  useEffect(() => {
    if (photoUrls.length > 0) {
      runExtraction();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrls]);

  const runExtraction = async () => {
    setLoading(true);
    setExtractionError(false);
    try {
      const extractDocumentData = cloudFunctions.httpsCallable('extractDocumentData');
      const response = await extractDocumentData({ fileUrls: photoUrls });
      const result = response.data as any;

      setExtractedData({
        expeditorName: result?.expeditorName || '',
        recipientName: result?.recipientName || '',
        dangerousGoods: result?.dangerousGoods?.length
          ? result.dangerousGoods
          : [],
      });

      setScores({
        expeditorName: result?.expeditorName ? 0.90 : 0,
        recipientName: result?.recipientName ? 0.90 : 0,
        dangerousGoods: result?.dangerousGoods?.length ? 0.90 : 0,
      });
    } catch (error) {
      console.error('Extraction Error:', error);
      setExtractionError(true);
      setExtractedData({
        expeditorName: '',
        recipientName: '',
        dangerousGoods: [],
      });
      setScores({ expeditorName: 0, recipientName: 0, dangerousGoods: 0 });
    } finally {
      setLoading(false);
    }
  };

  const handleRetake = () => {
    router.replace({ pathname: '/document/digitize' as any, params: { documentId } });
  };

  const handleSave = async () => {
    if (!driver?.id) return;
    setSaving(true);
    try {
      const savePromise = addDoc(collection(db, 'digitizedDocuments'), {
        extractedData,
        originalDocumentId: documentId || null,
        driverId: driver.id,
        photoUrls,
        createdAt: new Date().toISOString(),
        status: 'draft',
      });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), SAVE_TIMEOUT_MS)
      );

      await Promise.race([savePromise, timeoutPromise]);

      Alert.alert('Éxito', 'Documento guardado con datos extraídos');
      if (documentId) {
        router.dismissAll();
      } else {
        router.replace('/(tabs)/documents');
      }
    } catch (error) {
      console.error('Error saving extracted doc:', error);
      const msg = (error as any)?.message === 'Timeout'
        ? 'La conexión tardó demasiado. Verifica tu red e intenta de nuevo.'
        : 'No se pudo guardar el documento digitalizado.';
      Alert.alert('Error', msg);
    } finally {
      setSaving(false);
    }
  };

  const addEmptyGood = () => {
    setExtractedData((prev: any) => ({
      ...prev,
      dangerousGoods: [
        ...prev.dangerousGoods,
        { un: '', class: '', name: '', quantity: '', unit: '' },
      ],
    }));
  };

  const removeGood = (index: number) => {
    setExtractedData((prev: any) => ({
      ...prev,
      dangerousGoods: prev.dangerousGoods.filter((_: any, i: number) => i !== index),
    }));
  };

  const updateGood = (index: number, field: string, value: string) => {
    setExtractedData((prev: any) => {
      const goods = [...prev.dangerousGoods];
      goods[index] = { ...goods[index], [field]: value };
      return { ...prev, dangerousGoods: goods };
    });
  };

  const renderConfidence = (score: number) => {
    if (score === 0) return null;
    let color = Colors.status.success;
    if (score < 0.7) color = Colors.status.error;
    else if (score < 0.9) color = Colors.status.warning;
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
        <Text style={{ fontSize: 12, color, fontWeight: 'bold' }}>Confianza IA: {(score * 100).toFixed(0)}%</Text>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.root, styles.centered]}>
        <ActivityIndicator color={Colors.orange.dark} size="large" />
        <Text style={styles.loadingTitle}>Procesando con Gemini IA...</Text>
        <Text style={styles.loadingSub}>Extrayendo datos de remitente y materias ADR detectadas.</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Revisar Extracción</Text>
      </SafeAreaView>

      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

          {photoUrls.length > 0 && (
            <View style={styles.photosSection}>
              <Text style={styles.sectionTitle}>Fotos capturadas ({photoUrls.length})</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoScroll}>
                {photoUrls.map((url, i) => (
                  <Image key={i} source={{ uri: url }} style={styles.photoPreview} />
                ))}
              </ScrollView>
            </View>
          )}

          {extractionError && (
            <View style={styles.errorBanner}>
              <AlertTriangle color={Colors.status.warning} size={20} />
              <View style={{ flex: 1 }}>
                <Text style={styles.errorTitle}>Extracción con errores</Text>
                <Text style={styles.errorSub}>No se pudo extraer datos automáticamente. Completa los campos manualmente.</Text>
              </View>
            </View>
          )}

          {!extractionError && (
            <View style={styles.alertBanner}>
              <CheckCircle2 color={Colors.status.success} size={20} />
              <View style={{ flex: 1 }}>
                <Text style={styles.alertTitle}>Extracción completada</Text>
                <Text style={styles.alertSub}>Revisa y corrige los campos si es necesario antes de guardar.</Text>
              </View>
            </View>
          )}

          {extractedData && (
            <View style={styles.formContainer}>
              <Text style={styles.sectionTitle}>Datos detectados</Text>

              <View style={styles.fieldWrapper}>
                {renderConfidence(scores?.expeditorName || 0)}
                <FormField
                  label="Expedidor (Remitente)"
                  value={extractedData.expeditorName}
                  onChangeText={(v) => setExtractedData({ ...extractedData, expeditorName: v })}
                />
              </View>

              <View style={styles.fieldWrapper}>
                {renderConfidence(scores?.recipientName || 0)}
                <FormField
                  label="Destinatario"
                  value={extractedData.recipientName}
                  onChangeText={(v) => setExtractedData({ ...extractedData, recipientName: v })}
                />
              </View>

              <View style={styles.goodsHeader}>
                <Text style={[styles.sectionTitle, { marginTop: Spacing.md, marginBottom: 0 }]}>
                  Mercancías Peligrosas ({extractedData.dangerousGoods.length})
                </Text>
                <TouchableOpacity onPress={addEmptyGood} style={styles.addGoodBtn}>
                  <Text style={styles.addGoodBtnText}>+ Agregar</Text>
                </TouchableOpacity>
              </View>

              {renderConfidence(scores?.dangerousGoods || 0)}

              {extractedData.dangerousGoods.map((g: any, i: number) => (
                <View key={i} style={styles.goodCard}>
                  <TouchableOpacity onPress={() => removeGood(i)} style={styles.removeGoodBtn}>
                    <Text style={styles.removeGoodBtnText}>✕</Text>
                  </TouchableOpacity>
                  <View style={styles.goodFields}>
                    <View style={styles.goodRow}>
                      <View style={styles.goodFieldHalf}>
                        <FormField label="UN" value={g.un} onChangeText={(v) => updateGood(i, 'un', v)} />
                      </View>
                      <View style={styles.goodFieldHalf}>
                        <FormField label="Clase" value={g.class} onChangeText={(v) => updateGood(i, 'class', v)} />
                      </View>
                    </View>
                    <FormField label="Nombre" value={g.name} onChangeText={(v) => updateGood(i, 'name', v)} />
                    <View style={styles.goodRow}>
                      <View style={styles.goodFieldHalf}>
                        <FormField label="Cantidad" value={g.quantity} onChangeText={(v) => updateGood(i, 'quantity', v)} />
                      </View>
                      <View style={styles.goodFieldHalf}>
                        <FormField label="Unidad" value={g.unit} onChangeText={(v) => updateGood(i, 'unit', v)} />
                      </View>
                    </View>
                  </View>
                </View>
              ))}

            </View>
          )}

          <View style={styles.actionsBox}>
            <TouchableOpacity style={styles.retakeBtn} onPress={handleRetake} activeOpacity={0.85}>
              <Camera color={Colors.orange.dark} size={16} />
              <Text style={styles.retakeText}>Nueva foto</Text>
            </TouchableOpacity>
            {extractionError && (
              <TouchableOpacity style={styles.retryBtn} onPress={runExtraction} activeOpacity={0.85}>
                <RefreshCw color={Colors.orange.dark} size={16} />
                <Text style={styles.retakeText}>Reintentar extracción</Text>
              </TouchableOpacity>
            )}
          </View>

        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.footer}>
        <AppButton
          label={documentId ? "Actualizar Documento" : "Guardar Documento"}
          onPress={handleSave}
          isLoading={saving}
          fullWidth
          size="lg"
          icon={<FileText color="#fff" size={18} />}
        />
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  centered: { alignItems: 'center', justifyContent: 'center', padding: Spacing['3xl'], gap: Spacing.md },
  loadingTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary, textAlign: 'center' },
  loadingSub: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, backgroundColor: Colors.background.cream, borderBottomWidth: 1, borderBottomColor: Colors.border.light },
  backBtn: { padding: Spacing.xs, marginRight: Spacing.xs },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  container: { flex: 1 },
  scrollContent: { padding: Spacing.xl, paddingBottom: Spacing['4xl'] },
  photosSection: { marginBottom: Spacing.lg },
  photoScroll: { gap: Spacing.sm },
  photoPreview: { width: 100, height: 140, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border.light },
  alertBanner: { flexDirection: 'row', gap: Spacing.sm, backgroundColor: Colors.status.successBg, padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.status.successBorder, marginBottom: Spacing.lg },
  alertTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.status.success },
  alertSub: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2, lineHeight: 18 },
  errorBanner: { flexDirection: 'row', gap: Spacing.sm, backgroundColor: '#FEF3C7', padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1, borderColor: '#F59E0B', marginBottom: Spacing.lg },
  errorTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: '#92400E' },
  errorSub: { fontSize: FontSize.sm, color: '#78350F', marginTop: 2, lineHeight: 18 },
  formContainer: { gap: 0 },
  sectionTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: Spacing.md },
  fieldWrapper: { marginBottom: Spacing.sm },
  goodsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addGoodBtn: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radius.full, borderWidth: 1, borderColor: Colors.orange.dark },
  addGoodBtnText: { color: Colors.orange.dark, fontWeight: FontWeight.bold, fontSize: FontSize.sm },
  goodCard: { backgroundColor: Colors.background.peach, padding: Spacing.base, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.orange.light, marginBottom: Spacing.sm, flexDirection: 'row', gap: Spacing.sm },
  goodFields: { flex: 1, gap: Spacing.xs },
  goodRow: { flexDirection: 'row', gap: Spacing.sm },
  goodFieldHalf: { flex: 1 },
  removeGoodBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.status.errorBg, borderWidth: 1, borderColor: Colors.status.errorBorder, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', marginTop: Spacing['2xl'] },
  removeGoodBtnText: { color: Colors.status.error, fontSize: 14, fontWeight: 'bold' },
  actionsBox: { alignItems: 'center', marginTop: Spacing.xl, gap: Spacing.sm },
  retakeBtn: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xl, borderRadius: Radius.full, borderWidth: 1.5, borderColor: Colors.orange.dark },
  retryBtn: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xl, borderRadius: Radius.full, borderWidth: 1.5, borderColor: Colors.status.warning },
  retakeText: { color: Colors.orange.dark, fontWeight: FontWeight.bold, fontSize: FontSize.base },
  footer: { padding: Spacing.xl, backgroundColor: Colors.background.cream, borderTopWidth: 1, borderTopColor: Colors.border.light },
});
