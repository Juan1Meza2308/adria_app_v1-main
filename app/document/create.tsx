import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Alert,
  TextInput,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Building2, MapPin, Package, FileText, CheckCircle2, Search, PlusCircle, Trash2 } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { useDocumentStore } from '../../store/documentStore';
import { DangerousGood } from '../../types/document';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import Fuse from 'fuse.js';
import { unNumbers } from '../../data/unNumbers';
import { db } from '../../lib/firebase';
import { collection, getDocs, query, limit } from '@react-native-firebase/firestore';

export default function CreateDocumentScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { createDocument } = useDocumentStore();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [goods, setGoods] = useState<Omit<DangerousGood, 'id'>[]>([]);

  // Step 1 State
  const [formData, setFormData] = useState({
    expeditorName: '',
    expeditorAddress: '',
    recipientName: '',
    recipientAddress: '',
    vehiclePlate: '',
    transportDate: new Date().toISOString().split('T')[0],
  });
  
  // Autocomplete State
  const [businessEntities, setBusinessEntities] = useState<any[]>([]);
  const [showExpeditorSuggestions, setShowExpeditorSuggestions] = useState(false);
  const [showRecipientSuggestions, setShowRecipientSuggestions] = useState(false);

  // Step 2 State (UN Search)
  const [unQuery, setUnQuery] = useState('');
  const [selectedQuantity, setSelectedQuantity] = useState('1000');
  const [selectedUnit, setSelectedUnit] = useState('L');

  // Load Business Entities for Autocomplete
  useEffect(() => {
    const loadEntities = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'businessEntities'), limit(50)));
        const entities = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
        setBusinessEntities(entities);
      } catch (e) {
        console.warn('Could not load business entities', e);
      }
    };
    loadEntities();
  }, []);

  // Fuse.js Setup for UN Numbers
  const fuse = useMemo(() => new Fuse(unNumbers, {
    keys: ['unNumber', 'name'],
    threshold: 0.3,
  }), []);

  const searchResults = useMemo(() => {
    if (!unQuery) return unNumbers.slice(0, 5);
    return fuse.search(unQuery).map(res => res.item).slice(0, 5);
  }, [unQuery, fuse]);

  // Handlers
  const update = (key: string, value: string) => setFormData((prev) => ({ ...prev, [key]: value }));

  const handleEntitySelect = (entity: any, type: 'expeditor' | 'recipient') => {
    if (type === 'expeditor') {
      setFormData(prev => ({ ...prev, expeditorName: entity.name, expeditorAddress: entity.address }));
      setShowExpeditorSuggestions(false);
    } else {
      setFormData(prev => ({ ...prev, recipientName: entity.name, recipientAddress: entity.address }));
      setShowRecipientSuggestions(false);
    }
  };

  const handleNext = () => {
    if (step === 1) {
      if (!formData.expeditorName || !formData.expeditorAddress || !formData.recipientName || !formData.recipientAddress) {
        Alert.alert('Incompleto', 'Rellena todos los campos del expedidor y destinatario.');
        return;
      }
      setShowExpeditorSuggestions(false);
      setShowRecipientSuggestions(false);
    }
    if (step === 2) {
      if (goods.length === 0) {
        Alert.alert('Sin mercancía', 'Debes añadir al menos una materia peligrosa.');
        return;
      }
    }
    if (step < 3) setStep(step + 1);
  };

  const handleAddGood = (item: any) => {
    if (!selectedQuantity || isNaN(Number(selectedQuantity))) {
      Alert.alert('Error', 'Introduce una cantidad válida');
      return;
    }
    setGoods([...goods, {
      unNumber: item.unNumber,
      name: item.name,
      class: item.class,
      packingGroup: item.packingGroup || undefined,
      quantity: Number(selectedQuantity),
      unit: selectedUnit
    }]);
    setUnQuery('');
  };

  const removeGood = (index: number) => {
    const updated = [...goods];
    updated.splice(index, 1);
    setGoods(updated);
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

  // Autocomplete filtering based on input
  const expSuggestions = businessEntities.filter(e => e.name.toLowerCase().includes(formData.expeditorName.toLowerCase()) && formData.expeditorName.length > 0);
  const recSuggestions = businessEntities.filter(e => e.name.toLowerCase().includes(formData.recipientName.toLowerCase()) && formData.recipientName.length > 0);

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
              
              <View style={{zIndex: 10}}>
                <FormField
                  label="Nombre/Empresa"
                  value={formData.expeditorName}
                  onChangeText={(v) => { update('expeditorName', v); setShowExpeditorSuggestions(true); }}
                  placeholder="Buscar o escribir nombre"
                  required
                />
                {showExpeditorSuggestions && expSuggestions.length > 0 && (
                  <View style={styles.autocompleteList}>
                    {expSuggestions.map(entity => (
                      <TouchableOpacity key={entity.id} style={styles.suggestionItem} onPress={() => handleEntitySelect(entity, 'expeditor')}>
                        <Text style={styles.suggestionText}>{entity.name}</Text>
                        <Text style={styles.suggestionSubtext}>{entity.address}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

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
              
              <View style={{zIndex: 9}}>
                <FormField
                  label="Nombre/Empresa"
                  value={formData.recipientName}
                  onChangeText={(v) => { update('recipientName', v); setShowRecipientSuggestions(true); }}
                  placeholder="Buscar o escribir nombre"
                  required
                />
                {showRecipientSuggestions && recSuggestions.length > 0 && (
                  <View style={styles.autocompleteList}>
                    {recSuggestions.map(entity => (
                      <TouchableOpacity key={entity.id} style={styles.suggestionItem} onPress={() => handleEntitySelect(entity, 'recipient')}>
                        <Text style={styles.suggestionText}>{entity.name}</Text>
                        <Text style={styles.suggestionSubtext}>{entity.address}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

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
              
              <View style={styles.searchBox}>
                <Search color={Colors.text.secondary} size={20} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Buscar por número UN o nombre (ej. 1202, Gasóleo)"
                  value={unQuery}
                  onChangeText={setUnQuery}
                />
              </View>

              {searchResults.length > 0 && (
                <View style={styles.searchResultsContainer}>
                  {searchResults.map((item, idx) => (
                    <View key={idx} style={styles.searchResultItem}>
                      <View style={{ flex: 1, paddingRight: Spacing.sm }}>
                        <Text style={styles.resultUN}>UN {item.unNumber}</Text>
                        <Text style={styles.resultName} numberOfLines={2}>{item.name}</Text>
                        <Text style={styles.resultClass}>Clase {item.class} {item.packingGroup ? `| GE ${item.packingGroup}` : ''}</Text>
                      </View>
                      <View style={styles.addGoodControls}>
                        <View style={styles.quantityRow}>
                          <TextInput 
                            style={styles.qtyInput} 
                            value={selectedQuantity} 
                            onChangeText={setSelectedQuantity} 
                            keyboardType="numeric" 
                            placeholder="Cant."
                          />
                          <Text style={styles.unitText}>{selectedUnit}</Text>
                        </View>
                        <TouchableOpacity style={styles.addBtnIcon} onPress={() => handleAddGood(item)}>
                          <PlusCircle color={Colors.orange.dark} size={28} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {goods.length === 0 ? (
                <View style={styles.emptyGoods}>
                  <FileText color={Colors.text.secondary} size={32} />
                  <Text style={styles.emptyGoodsTitle}>No hay mercancías agregadas</Text>
                  <Text style={styles.emptyGoodsSub}>Busca una materia peligrosa y añádela a la lista.</Text>
                </View>
              ) : (
                <View style={{ marginTop: Spacing.xl }}>
                  <Text style={styles.sectionTitle}>Mercancías Agregadas</Text>
                  {goods.map((item, idx) => (
                    <View key={idx} style={styles.mockGoodCard}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.unBadge}><Text style={styles.unText}>UN {item.unNumber}</Text></View>
                        <Text style={styles.goodName}>{item.name}</Text>
                        <Text style={styles.goodDetail}>Clase {item.class}{item.packingGroup ? `, GE ${item.packingGroup}` : ''}</Text>
                        <Text style={styles.goodDetail}>{item.quantity} {item.unit}</Text>
                      </View>
                      <TouchableOpacity onPress={() => removeGood(idx)} style={styles.removeBtn}>
                        <Trash2 color={Colors.status.error} size={22} />
                      </TouchableOpacity>
                    </View>
                  ))}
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
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: Platform.OS === 'ios' ? Spacing.sm : 2, borderWidth: 1, borderColor: Colors.border.light, marginBottom: Spacing.md },
  searchInput: { flex: 1, marginLeft: Spacing.sm, fontSize: FontSize.base, color: Colors.text.primary },
  searchResultsContainer: { backgroundColor: '#fff', borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border.light, marginBottom: Spacing.xl },
  searchResultItem: { flexDirection: 'row', justifyContent: 'space-between', padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border.light },
  resultUN: { fontSize: FontSize.sm, fontWeight: 'bold', color: Colors.orange.dark },
  resultName: { fontSize: FontSize.sm, color: Colors.text.primary, marginVertical: 4 },
  resultClass: { fontSize: FontSize.xs, color: Colors.text.secondary },
  addGoodControls: { alignItems: 'center', justifyContent: 'space-between' },
  quantityRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  qtyInput: { width: 60, height: 36, borderWidth: 1, borderColor: Colors.border.light, borderRadius: Radius.md, paddingHorizontal: 8, fontSize: FontSize.sm, textAlign: 'center' },
  unitText: { marginLeft: 6, fontSize: FontSize.sm, color: Colors.text.secondary },
  addBtnIcon: { padding: 4 },
  autocompleteList: { position: 'absolute', top: 75, left: 0, right: 0, backgroundColor: '#fff', borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border.light, maxHeight: 150, zIndex: 100, ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 }, android: { elevation: 3 } }) },
  suggestionItem: { padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.ui.divider },
  suggestionText: { fontSize: FontSize.base, fontWeight: '500', color: Colors.text.primary },
  suggestionSubtext: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2 },
  emptyGoods: { alignItems: 'center', padding: Spacing.xl, backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl, borderWidth: 1, borderColor: Colors.border.light, borderStyle: 'dashed', marginTop: Spacing.md },
  emptyGoodsTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, marginTop: Spacing.sm, color: Colors.text.primary },
  emptyGoodsSub: { fontSize: FontSize.sm, color: Colors.text.secondary, textAlign: 'center', marginTop: 4 },
  mockGoodCard: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm, width: '100%', backgroundColor: Colors.background.peach, padding: Spacing.base, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.orange.light },
  unBadge: { alignSelf: 'flex-start', backgroundColor: Colors.orange.dark, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.sm, marginBottom: 8 },
  unText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  goodName: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text.primary },
  goodDetail: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2 },
  removeBtn: { padding: Spacing.sm },
  summaryBlock: { backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl, padding: Spacing.base, borderWidth: 1, borderColor: Colors.border.light, marginTop: Spacing.lg },
  summaryTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: Spacing.sm },
  summaryItem: { fontSize: FontSize.sm, color: Colors.text.secondary, lineHeight: 22 },
  footer: { padding: Spacing.xl, backgroundColor: Colors.background.cream, borderTopWidth: 1, borderTopColor: Colors.border.light },
});
