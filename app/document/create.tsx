import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Building2, MapPin, Package, FileText, CheckCircle2 } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { useDocumentStore } from '../../store/documentStore';
import { DangerousGood } from '../../types/document';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

export default function CreateDocumentScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { createDocument } = useDocumentStore();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [goods, setGoods] = useState<Omit<DangerousGood, 'id'>[]>([]);

  const [formData, setFormData] = useState({
    expeditorName: '',
    expeditorAddress: '',
    recipientName: '',
    recipientAddress: '',
    vehiclePlate: '',
    transportDate: new Date().toISOString().split('T')[0],
  });

  const update = (key: string, value: string) => setFormData((prev) => ({ ...prev, [key]: value }));

  const handleNext = () => {
    if (step === 1) {
      if (!formData.expeditorName || !formData.expeditorAddress || !formData.recipientName || !formData.recipientAddress) {
        Alert.alert('Incompleto', 'Rellena todos los campos del expedidor y destinatario.');
        return;
      }
    }
    if (step === 2) {
      if (goods.length === 0) {
        Alert.alert('Sin mercancía', 'Debes añadir al menos una materia peligrosa.');
        return;
      }
    }
    if (step < 3) setStep(step + 1);
  };

  const handleAddGood = () => {
    setGoods([...goods, {
      unNumber: 'UN 1202',
      name: 'GASÓLEO o COMBUSTIBLE PARA MOTORES DIESEL',
      class: '3',
      packingGroup: 'III',
      quantity: 1000,
      unit: 'Litros'
    }]);
  };

  const handlePrev = () => {
    if (step > 1) setStep(step - 1);
    else router.back();
  };

  const handleSubmit = async () => {
    if (!formData.vehiclePlate || !formData.transportDate) {
      Alert.alert('Incompleto', 'Rellena los datos del vehículo y fecha.');
      return;
    }

    setLoading(true);
    try {
      await createDocument({
        expeditor: { name: formData.expeditorName, address: formData.expeditorAddress, city: '', country: 'ES' },
        recipient: { name: formData.recipientName, address: formData.recipientAddress, city: '', country: 'ES' },
        vehiclePlate: formData.vehiclePlate,
        transportDate: formData.transportDate,
      }, goods);
      
      Alert.alert('Éxito', 'Documento creado correctamente', [
        { text: 'Aceptar', onPress: () => router.replace('/(tabs)/documents') }
      ]);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Error al guardar el documento en base de datos');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={handlePrev} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Crear Carta de Porte</Text>
      </SafeAreaView>

      <View style={styles.stepperContainer}>
        {[1, 2, 3].map((s) => (
          <View key={s} style={styles.stepIndicatorWrapper}>
            <View style={[styles.stepDot, step >= s && styles.stepDotActive]}>
              <Text style={[styles.stepNum, step >= s && styles.stepNumActive]}>{s}</Text>
            </View>
            {s < 3 && <View style={[styles.stepLine, step > s && styles.stepLineActive]} />}
          </View>
        ))}
      </View>

      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          
          {step === 1 && (
            <View style={styles.stepContent}>
              <View style={styles.sectionHeader}>
                <Building2 color={Colors.orange.dark} size={20} />
                <Text style={styles.sectionTitle}>Datos del Expedidor</Text>
              </View>
              <FormField
                label="Nombre/Empresa"
                value={formData.expeditorName}
                onChangeText={(v) => update('expeditorName', v)}
                placeholder="Nombre del expedidor"
                required
              />
              <FormField
                label="Dirección"
                value={formData.expeditorAddress}
                onChangeText={(v) => update('expeditorAddress', v)}
                placeholder="Calle, Ciudad, Provincia"
                required
              />

              <View style={[styles.sectionHeader, { marginTop: Spacing.lg }]}>
                <MapPin color={Colors.status.info} size={20} />
                <Text style={styles.sectionTitle}>Datos del Destinatario</Text>
              </View>
              <FormField
                label="Nombre/Empresa"
                value={formData.recipientName}
                onChangeText={(v) => update('recipientName', v)}
                placeholder="Nombre del destinatario"
                required
              />
              <FormField
                label="Dirección"
                value={formData.recipientAddress}
                onChangeText={(v) => update('recipientAddress', v)}
                placeholder="Calle, Ciudad, Provincia"
                required
              />
            </View>
          )}

          {step === 2 && (
            <View style={styles.stepContent}>
              <View style={styles.sectionHeader}>
                <Package color={Colors.orange.dark} size={20} />
                <Text style={styles.sectionTitle}>Mercancías Peligrosas</Text>
              </View>
              
              {goods.length === 0 ? (
                <View style={styles.emptyGoods}>
                  <FileText color={Colors.text.secondary} size={32} />
                  <Text style={styles.emptyGoodsTitle}>No hay mercancías agregadas</Text>
                  <Text style={styles.emptyGoodsSub}>Debes añadir al menos una materia peligrosa por su número UN.</Text>
                  <AppButton label="Añadir mercancía" onPress={handleAddGood} variant="outline" style={{ marginTop: Spacing.md }} />
                </View>
              ) : (
                <View>
                  {goods.map((item, idx) => (
                    <View key={idx} style={styles.mockGoodCard}>
                      <View style={styles.unBadge}><Text style={styles.unText}>{item.unNumber}</Text></View>
                      <Text style={styles.goodName}>{item.name}</Text>
                      <Text style={styles.goodDetail}>Clase {item.class}{item.packingGroup ? `, GE ${item.packingGroup}` : ''}</Text>
                      <Text style={styles.goodDetail}>{item.quantity} {item.unit}</Text>
                    </View>
                  ))}
                  <AppButton label="Añadir otra mercancía" onPress={handleAddGood} variant="outline" style={{ marginTop: Spacing.lg }} />
                </View>
              )}
            </View>
          )}

          {step === 3 && (
            <View style={styles.stepContent}>
              <View style={styles.sectionHeader}>
                <CheckCircle2 color={Colors.status.success} size={20} />
                <Text style={styles.sectionTitle}>Revisión y Transporte</Text>
              </View>
              <FormField
                label="Matrícula del Vehículo (Tractora)"
                value={formData.vehiclePlate}
                onChangeText={(v) => update('vehiclePlate', v)}
                placeholder="1234-XXX"
                required
              />
              <FormField
                label="Fecha de Transporte"
                value={formData.transportDate}
                onChangeText={(v) => update('transportDate', v)}
                placeholder="AAAA-MM-DD"
                required
              />
              
              <View style={styles.summaryBlock}>
                <Text style={styles.summaryTitle}>Resumen</Text>
                <Text style={styles.summaryItem}>• Expedidor: {formData.expeditorName || '—'}</Text>
                <Text style={styles.summaryItem}>• Destinatario: {formData.recipientName || '—'}</Text>
                <Text style={styles.summaryItem}>• Mercancías: {goods.length} materia(s)</Text>
                <Text style={styles.summaryItem}>• Matrícula: {formData.vehiclePlate || '—'}</Text>
              </View>
            </View>
          )}

        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.footer}>
        <AppButton
          label={step === 3 ? "Crear Documento" : "Siguiente"}
          onPress={step === 3 ? handleSubmit : handleNext}
          isLoading={loading}
          fullWidth
          size="lg"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    backgroundColor: Colors.background.cream, borderBottomWidth: 1, borderBottomColor: Colors.border.light
  },
  backBtn: { padding: Spacing.xs, marginRight: Spacing.xs },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  stepperContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: Spacing.lg,
    backgroundColor: Colors.background.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  stepIndicatorWrapper: { flexDirection: 'row', alignItems: 'center' },
  stepDot: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: Colors.background.beige,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.border.default,
  },
  stepDotActive: { backgroundColor: Colors.orange.dark, borderColor: Colors.orange.dark },
  stepNum: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.text.secondary },
  stepNumActive: { color: '#fff' },
  stepLine: { width: 40, height: 2, backgroundColor: Colors.border.default, marginHorizontal: 4 },
  stepLineActive: { backgroundColor: Colors.orange.dark },
  container: { flex: 1 },
  scrollContent: { padding: Spacing.xl, paddingBottom: Spacing['4xl'] },
  stepContent: { gap: 0 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.md },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  emptyGoods: { alignItems: 'center', padding: Spacing.xl, backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl, borderWidth: 1, borderColor: Colors.border.light, borderStyle: 'dashed' },
  emptyGoodsTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, marginTop: Spacing.sm, color: Colors.text.primary },
  emptyGoodsSub: { fontSize: FontSize.sm, color: Colors.text.secondary, textAlign: 'center', marginTop: 4 },
  mockGoodCard: { marginTop: Spacing.xl, width: '100%', backgroundColor: Colors.background.peach, padding: Spacing.base, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.orange.light },
  unBadge: { alignSelf: 'flex-start', backgroundColor: Colors.orange.dark, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.sm, marginBottom: 8 },
  unText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  goodName: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text.primary },
  goodDetail: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2 },
  summaryBlock: { backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl, padding: Spacing.base, borderWidth: 1, borderColor: Colors.border.light, marginTop: Spacing.lg },
  summaryTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: Spacing.sm },
  summaryItem: { fontSize: FontSize.sm, color: Colors.text.secondary, lineHeight: 22 },
  footer: { padding: Spacing.xl, backgroundColor: Colors.background.cream, borderTopWidth: 1, borderTopColor: Colors.border.light },
});
