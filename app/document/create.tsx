import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Building2, MapPin, Package, CheckCircle2, Search, X, Plus, Trash2 } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { useDocumentStore } from '../../store/documentStore';
import { DangerousGood } from '../../types/document';
import { db } from '../../lib/firebase';
import { collection, query, where, orderBy, limit, getDocs } from '@react-native-firebase/firestore';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

interface UNMaterial {
  unNumber: string;
  nameEs: string;
  class: string;
  packingGroup: string | null;
}

async function searchUnMaterials(text: string): Promise<UNMaterial[]> {
  const trimmed = text.trim();
  if (!trimmed) return [];

  try {
    const q = query(
      collection(db, 'unMaterials'),
      where('unNumber', '>=', trimmed),
      where('unNumber', '<=', trimmed + '\uf8ff'),
      orderBy('unNumber'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        unNumber: data.unNumber ?? d.id,
        nameEs: data.nameEs ?? data.name ?? '',
        class: data.class ?? '',
        packingGroup: data.packingGroup ?? null,
      };
    });
  } catch {
    return [];
  }
}

function UNSelectorModal({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (material: UNMaterial) => void;
}) {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<UNMaterial[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = useCallback(async (text: string) => {
    setSearch(text);
    if (text.length < 1) {
      setResults([]);
      return;
    }
    setLoading(true);
    const found = await searchUnMaterials(text);
    setResults(found);
    setLoading(false);
  }, []);

  const handleClose = () => {
    setSearch('');
    setResults([]);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <SafeAreaView style={styles.modalRoot} edges={['top']}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Buscar materia UN</Text>
          <TouchableOpacity onPress={handleClose} style={styles.modalClose}>
            <X color={Colors.text.primary} size={22} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchBox}>
          <Search color={Colors.text.tertiary} size={18} />
          <TextInput
            style={styles.searchInput}
            placeholder="Número UN (ej: 1203)"
            placeholderTextColor={Colors.text.tertiary}
            value={search}
            onChangeText={handleSearch}
            keyboardType="default"
            autoFocus
          />
          {loading && <ActivityIndicator size="small" color={Colors.orange.dark} />}
        </View>

        <FlatList
          data={results}
          keyExtractor={(item) => item.unNumber}
          contentContainerStyle={styles.resultsList}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            search.length > 0 && !loading ? (
              <Text style={styles.noResults}>No se encontraron materias para "{search}"</Text>
            ) : search.length === 0 ? (
              <Text style={styles.noResults}>Escribe un número UN para buscar (ej: 1203, 1090)</Text>
            ) : null
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.resultItem}
              onPress={() => {
                onSelect(item);
                handleClose();
              }}
              activeOpacity={0.7}
            >
              <View style={styles.unBadgeSmall}>
                <Text style={styles.unTextSmall}>UN {item.unNumber}</Text>
              </View>
              <View style={styles.resultInfo}>
                <Text style={styles.resultName} numberOfLines={2}>{item.nameEs || '—'}</Text>
                <Text style={styles.resultMeta}>
                  Clase {item.class}{item.packingGroup ? ` · GE ${item.packingGroup}` : ''}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

export default function CreateDocumentScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { createDocument } = useDocumentStore();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [goods, setGoods] = useState<Omit<DangerousGood, 'id'>[]>([]);
  const [showUNModal, setShowUNModal] = useState(false);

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

  const handleSelectMaterial = (material: UNMaterial) => {
    setGoods((prev) => [
      ...prev,
      {
        unNumber: `UN ${material.unNumber}`,
        name: material.nameEs,
        class: material.class,
        packingGroup: material.packingGroup ?? undefined,
        quantity: 1000,
        unit: 'kg',
      },
    ]);
  };

  const handleRemoveGood = (index: number) => {
    setGoods((prev) => prev.filter((_, i) => i !== index));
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
                  <Package color={Colors.text.secondary} size={32} />
                  <Text style={styles.emptyGoodsTitle}>No hay mercancías agregadas</Text>
                  <Text style={styles.emptyGoodsSub}>Añade materias peligrosas buscando por número UN.</Text>
                </View>
              ) : (
                <View style={styles.goodsList}>
                  {goods.map((item, idx) => (
                    <View key={idx} style={styles.goodCard}>
                      <View style={styles.goodCardHeader}>
                        <View style={styles.unBadge}><Text style={styles.unText}>{item.unNumber}</Text></View>
                        <TouchableOpacity onPress={() => handleRemoveGood(idx)} style={styles.removeBtn}>
                          <Trash2 color={Colors.status.error} size={16} />
                        </TouchableOpacity>
                      </View>
                      <Text style={styles.goodName}>{item.name}</Text>
                      <Text style={styles.goodDetail}>
                        Clase {item.class}{item.packingGroup ? `, GE ${item.packingGroup}` : ''}
                        {` · ${item.quantity} ${item.unit}`}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              <TouchableOpacity style={styles.addGoodBtn} onPress={() => setShowUNModal(true)} activeOpacity={0.8}>
                <Plus color={Colors.orange.dark} size={18} />
                <Text style={styles.addGoodText}>
                  {goods.length === 0 ? 'Añadir mercancía peligrosa' : 'Añadir otra mercancía'}
                </Text>
              </TouchableOpacity>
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

      <UNSelectorModal
        visible={showUNModal}
        onClose={() => setShowUNModal(false)}
        onSelect={handleSelectMaterial}
      />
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
  emptyGoods: {
    alignItems: 'center', padding: Spacing.xl,
    backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl,
    borderWidth: 1, borderColor: Colors.border.light, borderStyle: 'dashed',
    marginBottom: Spacing.lg,
  },
  emptyGoodsTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, marginTop: Spacing.sm, color: Colors.text.primary },
  emptyGoodsSub: { fontSize: FontSize.sm, color: Colors.text.secondary, textAlign: 'center', marginTop: 4 },
  goodsList: { gap: Spacing.sm, marginBottom: Spacing.md },
  goodCard: {
    backgroundColor: Colors.background.peach, padding: Spacing.base,
    borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.orange.light,
  },
  goodCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  unBadge: { alignSelf: 'flex-start', backgroundColor: Colors.orange.dark, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.sm },
  unText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  removeBtn: { padding: 4 },
  goodName: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text.primary },
  goodDetail: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2 },
  addGoodBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: Spacing.sm, paddingVertical: Spacing.md,
    borderRadius: Radius.xl, borderWidth: 1.5, borderColor: Colors.orange.dark,
    borderStyle: 'dashed', marginTop: Spacing.sm,
  },
  addGoodText: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.orange.dark },
  summaryBlock: { backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl, padding: Spacing.base, borderWidth: 1, borderColor: Colors.border.light, marginTop: Spacing.lg },
  summaryTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: Spacing.sm },
  summaryItem: { fontSize: FontSize.sm, color: Colors.text.secondary, lineHeight: 22 },
  footer: { padding: Spacing.xl, backgroundColor: Colors.background.cream, borderTopWidth: 1, borderTopColor: Colors.border.light },
  // Modal styles
  modalRoot: { flex: 1, backgroundColor: Colors.background.cream },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border.light,
  },
  modalTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  modalClose: { padding: Spacing.xs },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    margin: Spacing.base, backgroundColor: '#fff',
    borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border.default,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
  },
  searchInput: { flex: 1, fontSize: FontSize.base, color: Colors.text.primary, paddingVertical: 4 },
  resultsList: { paddingHorizontal: Spacing.base, paddingBottom: Spacing['4xl'], gap: Spacing.sm },
  noResults: { fontSize: FontSize.sm, color: Colors.text.tertiary, textAlign: 'center', marginTop: Spacing.xl, lineHeight: 22 },
  resultItem: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: '#fff', borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border.light,
  },
  unBadgeSmall: { backgroundColor: Colors.orange.dark, paddingHorizontal: 8, paddingVertical: 4, borderRadius: Radius.md, minWidth: 60, alignItems: 'center' },
  unTextSmall: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  resultInfo: { flex: 1 },
  resultName: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text.primary },
  resultMeta: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2 },
});
