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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Camera, RefreshCw, FileText, CheckCircle2 } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';

// Simulated AI extraction logic
const simulateAIExtraction = async (base64: string) => {
  return new Promise<any>((resolve) => {
    setTimeout(() => {
      resolve({
        expeditorName: 'Química Industrial S.A.',
        recipientName: 'Distribuidora Norte S.L.',
        dangerousGoods: [
          { un: '1202', class: '3', name: 'GASÓLEO', quantity: '2000', unit: 'L' }
        ]
      });
    }, 2500);
  });
};

export default function DigitizeReviewScreen() {
  const router = useRouter();
  const { documentId, imageBase64 } = useLocalSearchParams<{
    documentId?: string;
    imageBase64: string;
  }>();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [extractedData, setExtractedData] = useState<any>(null);

  useEffect(() => {
    if (imageBase64) {
      runExtraction();
    }
  }, [imageBase64]);

  const runExtraction = async () => {
    setLoading(true);
    const data = await simulateAIExtraction(imageBase64);
    setExtractedData(data);
    setLoading(false);
  };

  const handleRetake = () => {
    router.replace({ pathname: '/document/digitize' as any, params: { documentId } });
  };

  const handleSave = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 1000));
    setSaving(false);
    
    // Replace current views and go to the detail or list
    if (documentId) {
      router.back();
      router.back();
    } else {
      router.replace('/(tabs)/documents');
    }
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
          
          <View style={styles.alertBanner}>
            <CheckCircle2 color={Colors.status.success} size={20} />
            <View style={{ flex: 1 }}>
              <Text style={styles.alertTitle}>Extracción completada</Text>
              <Text style={styles.alertSub}>Revisa y corrige los campos si es necesario antes de guardar.</Text>
            </View>
          </View>

          {extractedData && (
            <View style={styles.formContainer}>
              <Text style={styles.sectionTitle}>Datos detectados</Text>
              
              <FormField
                label="Expedidor (Remitente)"
                value={extractedData.expeditorName}
                onChangeText={(v) => setExtractedData({...extractedData, expeditorName: v})}
              />
              
              <FormField
                label="Destinatario"
                value={extractedData.recipientName}
                onChangeText={(v) => setExtractedData({...extractedData, recipientName: v})}
              />

              <Text style={[styles.sectionTitle, { marginTop: Spacing.md }]}>Mercancías Peligrosas Detectadas</Text>

              {extractedData.dangerousGoods.map((g: any, i: number) => (
                <View key={i} style={styles.goodCard}>
                  <View style={styles.unBadge}><Text style={styles.unText}>UN {g.un}</Text></View>
                  <Text style={styles.goodName}>{g.name}</Text>
                  <Text style={styles.goodDetail}>Clase {g.class} · {g.quantity} {g.unit}</Text>
                </View>
              ))}

            </View>
          )}

          <View style={styles.actionsBox}>
            <TouchableOpacity style={styles.retakeBtn} onPress={handleRetake} activeOpacity={0.85}>
              <Camera color={Colors.orange.dark} size={16} />
              <Text style={styles.retakeText}>Nueva foto</Text>
            </TouchableOpacity>
          </View>
          
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.footer}>
        <AppButton
          label={documentId ? "Actualizar Documento" : "Crear Documento"}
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
  alertBanner: { flexDirection: 'row', gap: Spacing.sm, backgroundColor: Colors.status.successBg, padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.status.successBorder, marginBottom: Spacing.lg },
  alertTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.status.success },
  alertSub: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2, lineHeight: 18 },
  formContainer: { gap: 0 },
  sectionTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: Spacing.md },
  goodCard: { backgroundColor: Colors.background.peach, padding: Spacing.base, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.orange.light, marginBottom: Spacing.sm },
  unBadge: { alignSelf: 'flex-start', backgroundColor: Colors.orange.dark, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.sm, marginBottom: 6 },
  unText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  goodName: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text.primary },
  goodDetail: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2 },
  actionsBox: { alignItems: 'center', marginTop: Spacing.xl },
  retakeBtn: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xl, borderRadius: Radius.full, borderWidth: 1.5, borderColor: Colors.orange.dark },
  retakeText: { color: Colors.orange.dark, fontWeight: FontWeight.bold, fontSize: FontSize.base },
  footer: { padding: Spacing.xl, backgroundColor: Colors.background.cream, borderTopWidth: 1, borderTopColor: Colors.border.light },
});
