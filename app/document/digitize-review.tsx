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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Camera, FileText, CheckCircle2 } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';
import { cloudFunctions } from '../../lib/firebase';
import { useAuthStore } from '../../store/authStore';
import { useDocumentStore } from '../../store/documentStore';

const extractDocumentFn = cloudFunctions.httpsCallable('extractDocumentData');

interface ExtractedData {
  shipperName: string;
  shipperAddress: string;
  shipperContact: string;
  consigneeName: string;
  consigneeAddress: string;
  consigneeContact: string;
  transportDate: string;
  vehiclePlate: string;
  driverName: string;
  driverPhone: string;
  driverAdrCertificate: string;
  dangerousGoods: Array<{
    unNumber: string;
    properShippingName: string;
    classDivision: string;
    packingGroup?: string;
    quantity: number;
    unit: string;
    numberOfPackages?: number;
  }>;
  confidence: number;
}

export default function DigitizeReviewScreen() {
  const router = useRouter();
  const { documentId, imageBase64 } = useLocalSearchParams<{
    documentId?: string;
    imageBase64: string;
  }>();

  const { user, profile, driver } = useAuthStore();
  const { createDocument } = useDocumentStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(null);

  useEffect(() => {
    if (imageBase64) {
      runExtraction();
    }
  }, [imageBase64]);

  const runExtraction = async () => {
    setLoading(true);
    try {
      const result = await extractDocumentFn({
        imageBase64,
        mimeType: 'image/jpeg',
        driverId: driver?.id || user?.id || 'unknown',
        documentId: documentId ?? null,
      });

      const data = result.data as any;

      setExtractedData({
        shipperName: data.shipperName ?? '',
        shipperAddress: data.shipperAddress ?? '',
        shipperContact: data.shipperContact ?? '',
        consigneeName: data.consigneeName ?? '',
        consigneeAddress: data.consigneeAddress ?? '',
        consigneeContact: data.consigneeContact ?? '',
        transportDate: data.transportDate ?? '',
        vehiclePlate: data.vehiclePlate ?? '',
        driverName: data.driverName ?? profile?.fullName ?? '',
        driverPhone: data.driverPhone ?? '',
        driverAdrCertificate: data.driverAdrCertificate ?? driver?.adrCertNumber ?? '',
        dangerousGoods: (data.dangerousGoods ?? []).map((g: any) => ({
          unNumber: g.unNumber ?? '',
          properShippingName: g.properShippingName ?? '',
          classDivision: g.classDivision ?? '',
          packingGroup: g.packingGroup ?? undefined,
          quantity: Number(g.quantity) || 0,
          unit: g.unit ?? 'kg',
          numberOfPackages: g.numberOfPackages ?? 1,
        })),
        confidence: Number(data.confidence) || 0.5,
      });
    } catch (error: any) {
      console.error('Error extracting document:', error);
      Alert.alert(
        'Error de extracción',
        'No se pudo procesar el documento. Intenta con una foto más clara.',
        [{ text: 'Nueva foto', onPress: handleRetake }]
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRetake = () => {
    router.replace({ pathname: '/document/digitize' as any, params: { documentId } });
  };

  const handleSave = async () => {
    if (!extractedData) return;
    if (!user) {
      Alert.alert('Error', 'No hay usuario autenticado');
      return;
    }

    setSaving(true);
    try {
      await createDocument(
        {
          expeditor: {
            name: extractedData.shipperName,
            address: extractedData.shipperAddress,
            city: '',
            country: 'ES',
            contactName: extractedData.shipperContact || undefined,
          },
          recipient: {
            name: extractedData.consigneeName,
            address: extractedData.consigneeAddress,
            city: '',
            country: 'ES',
            contactName: extractedData.consigneeContact || undefined,
          },
          vehiclePlate: extractedData.vehiclePlate || undefined,
          transportDate: extractedData.transportDate || new Date().toISOString().split('T')[0],
        },
        extractedData.dangerousGoods.map((g) => ({
          unNumber: g.unNumber,
          name: g.properShippingName,
          class: g.classDivision,
          packingGroup: g.packingGroup,
          quantity: g.quantity,
          unit: g.unit,
        }))
      );

      Alert.alert('Documento creado', 'El documento ha sido guardado correctamente.', [
        { text: 'Ver documentos', onPress: () => router.replace('/(tabs)/documents') },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo guardar el documento.');
    } finally {
      setSaving(false);
    }
  };

  const update = (field: keyof ExtractedData, value: any) => {
    setExtractedData((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  if (loading) {
    return (
      <View style={[styles.root, styles.centered]}>
        <ActivityIndicator color={Colors.orange.dark} size="large" />
        <Text style={styles.loadingTitle}>Procesando con Gemini IA...</Text>
        <Text style={styles.loadingSub}>Extrayendo datos del documento ADR.</Text>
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

          <View style={styles.alertBanner}>
            <CheckCircle2 color={Colors.status.success} size={20} />
            <View style={{ flex: 1 }}>
              <Text style={styles.alertTitle}>Extracción completada</Text>
              <Text style={styles.alertSub}>Revisa y corrige los campos si es necesario antes de guardar.</Text>
            </View>
          </View>

          {extractedData && (
            <>
              <View style={styles.confidenceRow}>
                <Text style={styles.confidenceLabel}>Confianza de extracción</Text>
                <View style={[
                  styles.confidenceBadge,
                  { backgroundColor: extractedData.confidence >= 0.7 ? Colors.status.successBg : Colors.status.warningBg },
                ]}>
                  <Text style={[
                    styles.confidenceValue,
                    { color: extractedData.confidence >= 0.7 ? Colors.status.success : Colors.status.warning },
                  ]}>
                    {Math.round(extractedData.confidence * 100)}%
                  </Text>
                </View>
              </View>

              {/* EXPEDIDOR */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Expedidor (Remitente)</Text>
                <FormField label="Nombre" value={extractedData.shipperName} onChangeText={(v) => update('shipperName', v)} />
                <FormField label="Dirección" value={extractedData.shipperAddress} onChangeText={(v) => update('shipperAddress', v)} />
                <FormField label="Contacto" value={extractedData.shipperContact} onChangeText={(v) => update('shipperContact', v)} />
              </View>

              {/* DESTINATARIO */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Destinatario</Text>
                <FormField label="Nombre" value={extractedData.consigneeName} onChangeText={(v) => update('consigneeName', v)} />
                <FormField label="Dirección" value={extractedData.consigneeAddress} onChangeText={(v) => update('consigneeAddress', v)} />
                <FormField label="Contacto" value={extractedData.consigneeContact} onChangeText={(v) => update('consigneeContact', v)} />
              </View>

              {/* TRANSPORTE */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Datos de Transporte</Text>
                <FormField label="Fecha (YYYY-MM-DD)" value={extractedData.transportDate} onChangeText={(v) => update('transportDate', v)} placeholder="2025-01-15" />
                <FormField label="Matrícula" value={extractedData.vehiclePlate} onChangeText={(v) => update('vehiclePlate', v)} placeholder="1234ABC" />
                <FormField label="Conductor" value={extractedData.driverName} onChangeText={(v) => update('driverName', v)} />
                <FormField label="Teléfono conductor" value={extractedData.driverPhone} onChangeText={(v) => update('driverPhone', v)} />
                <FormField label="Certificado ADR" value={extractedData.driverAdrCertificate} onChangeText={(v) => update('driverAdrCertificate', v)} />
              </View>

              {/* MERCANCÍAS */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  Mercancías Peligrosas ({extractedData.dangerousGoods.length})
                </Text>
                {extractedData.dangerousGoods.length === 0 ? (
                  <Text style={styles.emptyGoods}>No se detectaron mercancías. Añádelas manualmente.</Text>
                ) : (
                  extractedData.dangerousGoods.map((g, i) => (
                    <View key={i} style={styles.goodCard}>
                      <View style={styles.unBadge}>
                        <Text style={styles.unText}>UN {g.unNumber}</Text>
                      </View>
                      <Text style={styles.goodName}>{g.properShippingName || '—'}</Text>
                      <Text style={styles.goodDetail}>
                        Clase {g.classDivision}
                        {g.packingGroup ? ` · GE ${g.packingGroup}` : ''}
                        {` · ${g.quantity} ${g.unit}`}
                        {g.numberOfPackages ? ` · ${g.numberOfPackages} bultos` : ''}
                      </Text>
                    </View>
                  ))
                )}
              </View>

              <View style={styles.actionsBox}>
                <TouchableOpacity style={styles.retakeBtn} onPress={handleRetake} activeOpacity={0.85}>
                  <Camera color={Colors.orange.dark} size={16} />
                  <Text style={styles.retakeText}>Nueva foto</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.footer}>
        <AppButton
          label={documentId ? 'Actualizar Documento' : 'Crear Documento'}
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
  alertBanner: { flexDirection: 'row', gap: Spacing.sm, backgroundColor: Colors.status.successBg, padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.status.successBorder, marginBottom: Spacing.md },
  alertTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.status.success },
  alertSub: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2, lineHeight: 18 },
  confidenceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.lg },
  confidenceLabel: { fontSize: FontSize.sm, color: Colors.text.secondary, fontWeight: FontWeight.medium },
  confidenceBadge: { paddingHorizontal: Spacing.md, paddingVertical: 4, borderRadius: Radius.full },
  confidenceValue: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  section: { marginBottom: Spacing.xl },
  sectionTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: Spacing.md },
  goodCard: { backgroundColor: Colors.background.peach, padding: Spacing.base, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.orange.light, marginBottom: Spacing.sm },
  unBadge: { alignSelf: 'flex-start', backgroundColor: Colors.orange.dark, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.sm, marginBottom: 6 },
  unText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  goodName: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text.primary },
  goodDetail: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2 },
  emptyGoods: { fontSize: FontSize.sm, color: Colors.text.tertiary, fontStyle: 'italic' },
  actionsBox: { alignItems: 'center', marginTop: Spacing.sm, marginBottom: Spacing.lg },
  retakeBtn: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xl, borderRadius: Radius.full, borderWidth: 1.5, borderColor: Colors.orange.dark },
  retakeText: { color: Colors.orange.dark, fontWeight: FontWeight.bold, fontSize: FontSize.base },
  footer: { padding: Spacing.xl, backgroundColor: Colors.background.cream, borderTopWidth: 1, borderTopColor: Colors.border.light },
});
