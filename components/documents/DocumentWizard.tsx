import React, { useState, useMemo, useCallback } from 'react';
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
import {
  ChevronLeft, Building2, MapPin, Package, CheckCircle2,
  Plus, Trash2, Truck, FileText, UserCheck, Anchor, Plane,
} from 'lucide-react-native';

import FormField from '../ui/FormField';
import AppButton from '../ui/AppButton';
import PlaceAutocomplete from '../ui/PlaceAutocomplete';
import UNSelectorModal, { getClassColor } from './UNSelectorModal';
import BusinessEntityPicker from './BusinessEntityPicker';

import { DangerousGood, TransportMode, DeclarantStatus, TransportDocument } from '../../types/document';
import { UNMaterial } from '../../services/unMaterialsService';
import { Place } from '../../services/googlePlacesService';
import { BusinessEntityRecord } from '../../services/businessEntityService';
import { validateNIF } from '../../utils/nif';
import { hasValidCoordinates } from '../../utils/coordinateUtils';
import { useAuthStore } from '../../store/authStore';

import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

// ---------- Tipos ----------

export interface WizardFormState {
  transportMode: TransportMode;

  // Expedidor
  shipperName: string;
  shipperAddress: string;
  shipperCity: string;
  shipperPostalCode: string;
  shipperCountry: string;
  shipperContact: string;
  shipperPhone: string;
  shipperNIF: string;
  originLat: number;
  originLng: number;

  // Destinatario
  consigneeName: string;
  consigneeAddress: string;
  consigneeCity: string;
  consigneePostalCode: string;
  consigneeCountry: string;
  consigneeContact: string;
  consigneePhone: string;
  consigneeNIF: string;
  destinationLat: number;
  destinationLng: number;

  // Cargador (opcional)
  loaderName: string;
  loaderAddress: string;
  loaderContact: string;
  loaderNIF: string;

  // Transportista (opcional)
  carrierName: string;
  carrierAddress: string;
  carrierContact: string;
  carrierCIF: string;

  // Declarante (opcional)
  declarantName: string;
  declarantStatus: DeclarantStatus | '';
  declarationPlace: string;

  // Vehículo
  vehiclePlate: string;
  trailerPlate: string;
  transportDate: string;
  tunnelCode: string;

  // Marítimo
  vesselName: string;
  portOfDeparture: string;
  portOfDischarge: string;

  // Aéreo
  airWaybillNumber: string;
  departureAirport: string;
  destinationAirport: string;

  // Contenedor
  containerId: string;
  sealNumber: string;
  containerType: string;
}

export const emptyForm = (): WizardFormState => ({
  transportMode: 'road',
  shipperName: '', shipperAddress: '', shipperCity: '', shipperPostalCode: '', shipperCountry: 'ES',
  shipperContact: '', shipperPhone: '', shipperNIF: '',
  originLat: 0, originLng: 0,
  consigneeName: '', consigneeAddress: '', consigneeCity: '', consigneePostalCode: '', consigneeCountry: 'ES',
  consigneeContact: '', consigneePhone: '', consigneeNIF: '',
  destinationLat: 0, destinationLng: 0,
  loaderName: '', loaderAddress: '', loaderContact: '', loaderNIF: '',
  carrierName: '', carrierAddress: '', carrierContact: '', carrierCIF: '',
  declarantName: '', declarantStatus: '', declarationPlace: '',
  vehiclePlate: '', trailerPlate: '',
  transportDate: new Date().toISOString().split('T')[0],
  tunnelCode: '',
  vesselName: '', portOfDeparture: '', portOfDischarge: '',
  airWaybillNumber: '', departureAirport: '', destinationAirport: '',
  containerId: '', sealNumber: '', containerType: '',
});

export function documentToWizardForm(doc: TransportDocument): WizardFormState {
  return {
    transportMode: doc.transportMode,
    shipperName: doc.expeditor?.name ?? '',
    shipperAddress: doc.expeditor?.address ?? '',
    shipperCity: doc.expeditor?.city ?? '',
    shipperPostalCode: doc.expeditor?.postalCode ?? '',
    shipperCountry: doc.expeditor?.country ?? 'ES',
    shipperContact: doc.expeditor?.contactName ?? '',
    shipperPhone: doc.expeditor?.contactPhone ?? '',
    shipperNIF: doc.expeditor?.taxId ?? '',
    originLat: doc.originLat ?? doc.expeditor?.lat ?? 0,
    originLng: doc.originLng ?? doc.expeditor?.lng ?? 0,
    consigneeName: doc.recipient?.name ?? '',
    consigneeAddress: doc.recipient?.address ?? '',
    consigneeCity: doc.recipient?.city ?? '',
    consigneePostalCode: doc.recipient?.postalCode ?? '',
    consigneeCountry: doc.recipient?.country ?? 'ES',
    consigneeContact: doc.recipient?.contactName ?? '',
    consigneePhone: doc.recipient?.contactPhone ?? '',
    consigneeNIF: doc.recipient?.taxId ?? '',
    destinationLat: doc.destinationLat ?? doc.recipient?.lat ?? 0,
    destinationLng: doc.destinationLng ?? doc.recipient?.lng ?? 0,
    loaderName: doc.loader?.name ?? '',
    loaderAddress: doc.loader?.address ?? '',
    loaderContact: doc.loader?.contactName ?? '',
    loaderNIF: doc.loader?.taxId ?? '',
    carrierName: doc.carrier?.name ?? '',
    carrierAddress: doc.carrier?.address ?? '',
    carrierContact: doc.carrier?.contactName ?? '',
    carrierCIF: doc.carrier?.taxId ?? '',
    declarantName: doc.declarantName ?? '',
    declarantStatus: doc.declarantStatus ?? '',
    declarationPlace: doc.declarationPlace ?? '',
    vehiclePlate: doc.vehiclePlate ?? '',
    trailerPlate: doc.trailerPlate ?? '',
    transportDate: doc.transportDate ? doc.transportDate.split('T')[0] : new Date().toISOString().split('T')[0],
    tunnelCode: doc.tunnelCode ?? '',
    vesselName: doc.vesselName ?? '',
    portOfDeparture: doc.portOfDeparture ?? '',
    portOfDischarge: doc.portOfDischarge ?? '',
    airWaybillNumber: doc.airWaybillNumber ?? '',
    departureAirport: doc.departureAirport ?? '',
    destinationAirport: doc.destinationAirport ?? '',
    containerId: doc.containerId ?? '',
    sealNumber: doc.sealNumber ?? '',
    containerType: doc.containerType ?? '',
  };
}

export function wizardFormToDocument(form: WizardFormState): Partial<TransportDocument> {
  return {
    transportMode: form.transportMode,
    expeditor: {
      name: form.shipperName,
      address: form.shipperAddress,
      city: form.shipperCity,
      country: form.shipperCountry || 'ES',
      postalCode: form.shipperPostalCode || undefined,
      contactName: form.shipperContact || undefined,
      contactPhone: form.shipperPhone || undefined,
      taxId: form.shipperNIF || undefined,
      lat: form.originLat || undefined,
      lng: form.originLng || undefined,
    },
    recipient: {
      name: form.consigneeName,
      address: form.consigneeAddress,
      city: form.consigneeCity,
      country: form.consigneeCountry || 'ES',
      postalCode: form.consigneePostalCode || undefined,
      contactName: form.consigneeContact || undefined,
      contactPhone: form.consigneePhone || undefined,
      taxId: form.consigneeNIF || undefined,
      lat: form.destinationLat || undefined,
      lng: form.destinationLng || undefined,
    },
    loader: form.loaderName
      ? {
          name: form.loaderName,
          address: form.loaderAddress,
          city: '',
          country: 'ES',
          contactName: form.loaderContact || undefined,
          taxId: form.loaderNIF || undefined,
        }
      : undefined,
    carrier: form.carrierName
      ? {
          name: form.carrierName,
          address: form.carrierAddress,
          city: '',
          country: 'ES',
          contactName: form.carrierContact || undefined,
          taxId: form.carrierCIF || undefined,
        }
      : undefined,
    declarantName: form.declarantName || undefined,
    declarantStatus: (form.declarantStatus || undefined) as DeclarantStatus | undefined,
    declarationPlace: form.declarationPlace || undefined,
    vehiclePlate: form.vehiclePlate || undefined,
    trailerPlate: form.trailerPlate || undefined,
    transportDate: form.transportDate,
    tunnelCode: form.tunnelCode || undefined,
    originLat: form.originLat || undefined,
    originLng: form.originLng || undefined,
    destinationLat: form.destinationLat || undefined,
    destinationLng: form.destinationLng || undefined,
    vesselName: form.vesselName || undefined,
    portOfDeparture: form.portOfDeparture || undefined,
    portOfDischarge: form.portOfDischarge || undefined,
    airWaybillNumber: form.airWaybillNumber || undefined,
    departureAirport: form.departureAirport || undefined,
    destinationAirport: form.destinationAirport || undefined,
    containerId: form.containerId || undefined,
    sealNumber: form.sealNumber || undefined,
    containerType: form.containerType || undefined,
  };
}

interface Props {
  initialForm?: WizardFormState;
  initialGoods?: Omit<DangerousGood, 'id'>[];
  mode: 'create' | 'edit';
  onSubmit: (form: WizardFormState, goods: Omit<DangerousGood, 'id'>[]) => Promise<void>;
  onCancel: () => void;
  headerTitle?: string;
}

// ---------- Componente principal ----------

export default function DocumentWizard({
  initialForm,
  initialGoods,
  mode,
  onSubmit,
  onCancel,
  headerTitle,
}: Props) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<WizardFormState>(initialForm ?? emptyForm());
  const [goods, setGoods] = useState<Omit<DangerousGood, 'id'>[]>(initialGoods ?? []);
  const [showUNModal, setShowUNModal] = useState(false);
  const userId = useAuthStore((s) => s.user?.id);

  const applyBusinessEntity = useCallback((role: 'shipper' | 'consignee', entity: BusinessEntityRecord) => {
    if (role === 'shipper') {
      setForm((prev) => ({
        ...prev,
        shipperName: entity.name,
        shipperAddress: entity.address,
        shipperCity: entity.city ?? '',
        shipperPostalCode: entity.postalCode ?? '',
        shipperCountry: entity.country ?? 'ES',
        shipperNIF: entity.taxId ?? '',
        shipperContact: entity.contactPerson ?? '',
        shipperPhone: entity.phone ?? '',
        originLat: entity.defaultLatitude ?? 0,
        originLng: entity.defaultLongitude ?? 0,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        consigneeName: entity.name,
        consigneeAddress: entity.address,
        consigneeCity: entity.city ?? '',
        consigneePostalCode: entity.postalCode ?? '',
        consigneeCountry: entity.country ?? 'ES',
        consigneeNIF: entity.taxId ?? '',
        consigneeContact: entity.contactPerson ?? '',
        consigneePhone: entity.phone ?? '',
        destinationLat: entity.defaultLatitude ?? 0,
        destinationLng: entity.defaultLongitude ?? 0,
      }));
    }
  }, []);

  const update = useCallback(<K extends keyof WizardFormState>(key: K, value: WizardFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleShipperSelect = useCallback((place: Place) => {
    setForm((prev) => ({
      ...prev,
      shipperName: prev.shipperName || place.name,
      shipperAddress: place.address,
      shipperCity: place.city,
      shipperPostalCode: place.postalCode,
      originLat: place.latitude,
      originLng: place.longitude,
    }));
  }, []);

  const handleConsigneeSelect = useCallback((place: Place) => {
    setForm((prev) => ({
      ...prev,
      consigneeName: prev.consigneeName || place.name,
      consigneeAddress: place.address,
      consigneeCity: place.city,
      consigneePostalCode: place.postalCode,
      destinationLat: place.latitude,
      destinationLng: place.longitude,
    }));
  }, []);

  const handleSelectMaterial = (material: UNMaterial) => {
    setGoods((prev) => [
      ...prev,
      {
        unNumber: `UN ${material.unNumber}`,
        name: material.name,
        class: material.class,
        packingGroup: material.packingGroup ?? undefined,
        quantity: 1000,
        unit: 'kg',
      },
    ]);
  };

  const removeGood = (index: number) => {
    setGoods((prev) => prev.filter((_, i) => i !== index));
  };

  const updateGood = (index: number, patch: Partial<Omit<DangerousGood, 'id'>>) => {
    setGoods((prev) => prev.map((g, i) => (i === index ? { ...g, ...patch } : g)));
  };

  const validateStep = (): string | null => {
    if (step === 1) {
      if (!form.vehiclePlate) return 'Introduce la matrícula del vehículo.';
      if (!form.transportDate) return 'Introduce la fecha de transporte.';
      if (form.transportMode === 'maritime' && !form.vesselName && !form.portOfDeparture) {
        return 'En modo marítimo indica al menos buque o puerto de salida.';
      }
      if (form.transportMode === 'air' && !form.airWaybillNumber && !form.departureAirport) {
        return 'En modo aéreo indica al menos AWB o aeropuerto de salida.';
      }
    }
    if (step === 2) {
      if (!form.shipperName) return 'Nombre del expedidor es obligatorio.';
      if (!form.shipperAddress) return 'Dirección del expedidor es obligatoria.';
      if (!hasValidCoordinates(form.originLat, form.originLng)) {
        return 'Selecciona la dirección del expedidor desde el buscador para obtener coordenadas válidas.';
      }
      if (form.shipperNIF && !validateNIF(form.shipperNIF)) {
        return 'El NIF/CIF del expedidor no tiene un formato válido.';
      }
      if (form.loaderNIF && !validateNIF(form.loaderNIF)) {
        return 'El NIF/CIF del cargador no tiene un formato válido.';
      }
    }
    if (step === 3) {
      if (!form.consigneeName) return 'Nombre del destinatario es obligatorio.';
      if (!form.consigneeAddress) return 'Dirección del destinatario es obligatoria.';
      if (!hasValidCoordinates(form.destinationLat, form.destinationLng)) {
        return 'Selecciona la dirección del destinatario desde el buscador para obtener coordenadas válidas.';
      }
      if (form.consigneeNIF && !validateNIF(form.consigneeNIF)) {
        return 'El NIF/CIF del destinatario no tiene un formato válido.';
      }
    }
    if (step === 4) {
      if (goods.length === 0) return 'Añade al menos una mercancía peligrosa.';
      const invalid = goods.find((g) => !g.quantity || g.quantity <= 0);
      if (invalid) return 'Todas las mercancías deben tener cantidad > 0.';
    }
    if (step === 5) {
      if (form.carrierCIF && !validateNIF(form.carrierCIF)) {
        return 'El CIF del transportista no tiene un formato válido.';
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep();
    if (err) {
      Alert.alert('Revisa el formulario', err);
      return;
    }
    if (step < 5) setStep(step + 1);
  };

  const handlePrev = () => {
    if (step > 1) setStep(step - 1);
    else onCancel();
  };

  const handleSubmit = async () => {
    const err = validateStep();
    if (err) {
      Alert.alert('Revisa el formulario', err);
      return;
    }
    setLoading(true);
    try {
      await onSubmit(form, goods);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo guardar el documento.');
    } finally {
      setLoading(false);
    }
  };

  const submitLabel = useMemo(() => {
    if (step < 5) return 'Siguiente';
    return mode === 'edit' ? 'Guardar cambios' : 'Crear documento';
  }, [step, mode]);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={handlePrev} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{headerTitle ?? (mode === 'edit' ? 'Editar Documento' : 'Crear Carta de Porte')}</Text>
      </SafeAreaView>

      <View style={styles.stepperContainer}>
        {[1, 2, 3, 4, 5].map((s) => (
          <View key={s} style={styles.stepIndicatorWrapper}>
            <View style={[styles.stepDot, step >= s && styles.stepDotActive]}>
              <Text style={[styles.stepNum, step >= s && styles.stepNumActive]}>{s}</Text>
            </View>
            {s < 5 && <View style={[styles.stepLine, step > s && styles.stepLineActive]} />}
          </View>
        ))}
      </View>

      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

          {step === 1 && (
            <View>
              <View style={styles.sectionHeader}>
                <Truck color={Colors.orange.dark} size={20} />
                <Text style={styles.sectionTitle}>Modo y datos del transporte</Text>
              </View>

              <Text style={styles.fieldLabel}>Modo de transporte *</Text>
              <View style={styles.modeRow}>
                {(['road', 'maritime', 'air'] as const).map((m) => {
                  const active = form.transportMode === m;
                  const Icon = m === 'road' ? Truck : m === 'maritime' ? Anchor : Plane;
                  const label = m === 'road' ? 'Carretera' : m === 'maritime' ? 'Marítimo' : 'Aéreo';
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => update('transportMode', m)}
                      style={[styles.modeCard, active && styles.modeCardActive]}
                      activeOpacity={0.7}
                    >
                      <Icon color={active ? '#fff' : Colors.text.secondary} size={20} />
                      <Text style={[styles.modeCardText, active && styles.modeCardTextActive]}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <FormField label="Matrícula del vehículo (tractora)" value={form.vehiclePlate} onChangeText={(v) => update('vehiclePlate', v)} placeholder="1234-XXX" required />
              <FormField label="Matrícula del remolque" value={form.trailerPlate} onChangeText={(v) => update('trailerPlate', v)} placeholder="Opcional" />
              <FormField label="Fecha de transporte" value={form.transportDate} onChangeText={(v) => update('transportDate', v)} placeholder="AAAA-MM-DD" required />
              <FormField label="Código de restricción en túneles" value={form.tunnelCode} onChangeText={(v) => update('tunnelCode', v.toUpperCase())} placeholder="Ej: D/E, C/D, (-)" />

              {form.transportMode === 'maritime' && (
                <>
                  <View style={[styles.sectionHeader, { marginTop: Spacing.lg }]}>
                    <Anchor color={Colors.status.info} size={18} />
                    <Text style={styles.sectionTitle}>Marítimo</Text>
                  </View>
                  <FormField label="Buque (Vessel)" value={form.vesselName} onChangeText={(v) => update('vesselName', v)} placeholder="Nombre del buque" />
                  <FormField label="Puerto de salida" value={form.portOfDeparture} onChangeText={(v) => update('portOfDeparture', v)} placeholder="Ej: Barcelona" />
                  <FormField label="Puerto de descarga" value={form.portOfDischarge} onChangeText={(v) => update('portOfDischarge', v)} placeholder="Ej: Algeciras" />
                  <FormField label="ID de contenedor" value={form.containerId} onChangeText={(v) => update('containerId', v)} placeholder="BIC code" />
                  <FormField label="Nº de precinto" value={form.sealNumber} onChangeText={(v) => update('sealNumber', v)} />
                  <FormField label="Tipo de contenedor" value={form.containerType} onChangeText={(v) => update('containerType', v)} placeholder="20ft, 40ft, reefer..." />
                </>
              )}

              {form.transportMode === 'air' && (
                <>
                  <View style={[styles.sectionHeader, { marginTop: Spacing.lg }]}>
                    <Plane color={Colors.status.info} size={18} />
                    <Text style={styles.sectionTitle}>Aéreo</Text>
                  </View>
                  <FormField label="Nº Air Waybill (AWB)" value={form.airWaybillNumber} onChangeText={(v) => update('airWaybillNumber', v)} />
                  <FormField label="Aeropuerto de salida" value={form.departureAirport} onChangeText={(v) => update('departureAirport', v)} placeholder="IATA" />
                  <FormField label="Aeropuerto de destino" value={form.destinationAirport} onChangeText={(v) => update('destinationAirport', v)} placeholder="IATA" />
                </>
              )}
            </View>
          )}

          {step === 2 && (
            <View>
              <View style={styles.sectionHeader}>
                <Building2 color={Colors.orange.dark} size={20} />
                <Text style={styles.sectionTitle}>Expedidor</Text>
              </View>

              {userId ? (
                <BusinessEntityPicker
                  userId={userId}
                  role="shipper"
                  onSelect={(e) => applyBusinessEntity('shipper', e)}
                />
              ) : null}

              <FormField label="Nombre / Empresa" value={form.shipperName} onChangeText={(v) => update('shipperName', v)} placeholder="Nombre del expedidor" required />
              <PlaceAutocomplete
                label="Dirección (con coordenadas)"
                value={form.shipperAddress}
                onInputChange={(v) => update('shipperAddress', v)}
                onSelect={handleShipperSelect}
                selectedCoords={form.originLat !== 0 ? { lat: form.originLat, lng: form.originLng } : null}
                placeholder="Calle, ciudad..."
                required
              />
              <FormField label="NIF / CIF" value={form.shipperNIF} onChangeText={(v) => update('shipperNIF', v.toUpperCase())} placeholder="B12345678" />
              <FormField label="Persona de contacto" value={form.shipperContact} onChangeText={(v) => update('shipperContact', v)} />
              <FormField label="Teléfono de contacto" value={form.shipperPhone} onChangeText={(v) => update('shipperPhone', v)} keyboardType="phone-pad" />

              <View style={[styles.sectionHeader, { marginTop: Spacing.xl }]}>
                <Package color={Colors.text.secondary} size={18} />
                <Text style={styles.sectionTitleSecondary}>Cargador (opcional)</Text>
              </View>
              <FormField label="Nombre del cargador" value={form.loaderName} onChangeText={(v) => update('loaderName', v)} />
              <FormField label="Dirección" value={form.loaderAddress} onChangeText={(v) => update('loaderAddress', v)} />
              <FormField label="NIF/CIF" value={form.loaderNIF} onChangeText={(v) => update('loaderNIF', v.toUpperCase())} />
              <FormField label="Contacto" value={form.loaderContact} onChangeText={(v) => update('loaderContact', v)} />
            </View>
          )}

          {step === 3 && (
            <View>
              <View style={styles.sectionHeader}>
                <MapPin color={Colors.status.info} size={20} />
                <Text style={styles.sectionTitle}>Destinatario</Text>
              </View>

              {userId ? (
                <BusinessEntityPicker
                  userId={userId}
                  role="consignee"
                  onSelect={(e) => applyBusinessEntity('consignee', e)}
                />
              ) : null}

              <FormField label="Nombre / Empresa" value={form.consigneeName} onChangeText={(v) => update('consigneeName', v)} placeholder="Nombre del destinatario" required />
              <PlaceAutocomplete
                label="Dirección (con coordenadas)"
                value={form.consigneeAddress}
                onInputChange={(v) => update('consigneeAddress', v)}
                onSelect={handleConsigneeSelect}
                selectedCoords={form.destinationLat !== 0 ? { lat: form.destinationLat, lng: form.destinationLng } : null}
                placeholder="Calle, ciudad..."
                required
              />
              <FormField label="NIF / CIF" value={form.consigneeNIF} onChangeText={(v) => update('consigneeNIF', v.toUpperCase())} placeholder="B12345678" />
              <FormField label="Persona de contacto" value={form.consigneeContact} onChangeText={(v) => update('consigneeContact', v)} />
              <FormField label="Teléfono de contacto" value={form.consigneePhone} onChangeText={(v) => update('consigneePhone', v)} keyboardType="phone-pad" />
            </View>
          )}

          {step === 4 && (
            <View>
              <View style={styles.sectionHeader}>
                <Package color={Colors.orange.dark} size={20} />
                <Text style={styles.sectionTitle}>Mercancías peligrosas</Text>
              </View>

              {goods.length === 0 ? (
                <View style={styles.emptyGoods}>
                  <Package color={Colors.text.secondary} size={32} />
                  <Text style={styles.emptyGoodsTitle}>No hay mercancías agregadas</Text>
                  <Text style={styles.emptyGoodsSub}>Añade materias peligrosas buscando por número UN.</Text>
                </View>
              ) : (
                <View style={{ gap: Spacing.sm, marginBottom: Spacing.md }}>
                  {goods.map((item, idx) => {
                    const clr = getClassColor(item.class);
                    return (
                      <View key={idx} style={styles.goodCard}>
                        <View style={styles.goodCardHeader}>
                          <View style={styles.unBadge}><Text style={styles.unText}>{item.unNumber}</Text></View>
                          <TouchableOpacity onPress={() => removeGood(idx)} style={{ padding: 4 }}>
                            <Trash2 color={Colors.status.error} size={16} />
                          </TouchableOpacity>
                        </View>
                        <Text style={styles.goodName}>{item.name}</Text>
                        <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                          <View style={[styles.classPill, { backgroundColor: clr.bg }]}>
                            <Text style={[styles.classPillText, { color: clr.text }]}>Clase {item.class}</Text>
                          </View>
                          {item.packingGroup && (
                            <View style={styles.gePill}>
                              <Text style={styles.gePillText}>GE {item.packingGroup}</Text>
                            </View>
                          )}
                        </View>
                        <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm }}>
                          <View style={{ flex: 1 }}>
                            <FormField
                              label="Cantidad"
                              value={String(item.quantity)}
                              onChangeText={(v) => updateGood(idx, { quantity: Number(v) || 0 })}
                              keyboardType="numeric"
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <FormField label="Unidad" value={item.unit} onChangeText={(v) => updateGood(idx, { unit: v })} placeholder="kg, L" />
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                          <View style={{ flex: 1 }}>
                            <FormField label="Bultos" value={String(item.numberOfPackages ?? '')} onChangeText={(v) => updateGood(idx, { numberOfPackages: v ? Number(v) : undefined })} keyboardType="numeric" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <FormField label="Embalaje" value={item.packagingType ?? ''} onChangeText={(v) => updateGood(idx, { packagingType: v })} placeholder="Bidón, IBC..." />
                          </View>
                        </View>
                        {form.transportMode === 'maritime' && (
                          <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: 2 }}>
                            <View style={{ flex: 1 }}>
                              <FormField label="P. inflamación (°C)" value={String(item.flashPoint ?? '')} onChangeText={(v) => updateGood(idx, { flashPoint: v ? Number(v) : undefined })} keyboardType="numeric" />
                            </View>
                            <View style={{ flex: 1 }}>
                              <FormField label="EMS" value={item.emsCode ?? ''} onChangeText={(v) => updateGood(idx, { emsCode: v })} placeholder="F-A S-B" />
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })}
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

          {step === 5 && (
            <View>
              <View style={styles.sectionHeader}>
                <UserCheck color={Colors.orange.dark} size={20} />
                <Text style={styles.sectionTitle}>Transportista (opcional)</Text>
              </View>
              <FormField label="Nombre" value={form.carrierName} onChangeText={(v) => update('carrierName', v)} />
              <FormField label="CIF" value={form.carrierCIF} onChangeText={(v) => update('carrierCIF', v.toUpperCase())} />
              <FormField label="Dirección" value={form.carrierAddress} onChangeText={(v) => update('carrierAddress', v)} />
              <FormField label="Contacto" value={form.carrierContact} onChangeText={(v) => update('carrierContact', v)} />

              <View style={[styles.sectionHeader, { marginTop: Spacing.lg }]}>
                <FileText color={Colors.orange.dark} size={20} />
                <Text style={styles.sectionTitle}>Declarante</Text>
              </View>
              <FormField label="Nombre del declarante" value={form.declarantName} onChangeText={(v) => update('declarantName', v)} />
              <Text style={styles.fieldLabel}>Rol del declarante</Text>
              <View style={styles.roleRow}>
                {(['shipper', 'consignee', 'loader', 'forwarder', 'carrier'] as DeclarantStatus[]).map((r) => {
                  const active = form.declarantStatus === r;
                  const label = r === 'shipper' ? 'Expedidor' : r === 'consignee' ? 'Destinatario' : r === 'loader' ? 'Cargador' : r === 'forwarder' ? 'Transitario' : 'Transportista';
                  return (
                    <TouchableOpacity
                      key={r}
                      onPress={() => update('declarantStatus', active ? '' : r)}
                      style={[styles.rolePill, active && styles.rolePillActive]}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.rolePillText, active && styles.rolePillTextActive]}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <FormField label="Lugar de declaración" value={form.declarationPlace} onChangeText={(v) => update('declarationPlace', v)} />

              <View style={styles.summaryBlock}>
                <View style={{ flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', marginBottom: Spacing.sm }}>
                  <CheckCircle2 color={Colors.status.success} size={18} />
                  <Text style={styles.summaryTitle}>Resumen</Text>
                </View>
                <Text style={styles.summaryItem}>• Modo: {form.transportMode === 'road' ? 'Carretera' : form.transportMode === 'maritime' ? 'Marítimo' : 'Aéreo'}</Text>
                <Text style={styles.summaryItem}>• Expedidor: {form.shipperName || '—'}</Text>
                <Text style={styles.summaryItem}>• Destinatario: {form.consigneeName || '—'}</Text>
                <Text style={styles.summaryItem}>• Mercancías: {goods.length} materia(s)</Text>
                <Text style={styles.summaryItem}>• Vehículo: {form.vehiclePlate || '—'}</Text>
                <Text style={styles.summaryItem}>• Fecha: {form.transportDate || '—'}</Text>
                <Text style={styles.summaryItem}>
                  • Coords: origen {hasValidCoordinates(form.originLat, form.originLng) ? '✓' : '✗'}, destino {hasValidCoordinates(form.destinationLat, form.destinationLng) ? '✓' : '✗'}
                </Text>
              </View>
            </View>
          )}

        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.footer}>
        <AppButton
          label={submitLabel}
          onPress={step === 5 ? handleSubmit : handleNext}
          isLoading={loading}
          fullWidth
          size="lg"
        />
      </View>

      <UNSelectorModal visible={showUNModal} onClose={() => setShowUNModal(false)} onSelect={handleSelectMaterial} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    backgroundColor: Colors.background.cream, borderBottomWidth: 1, borderBottomColor: Colors.border.light,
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
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: Colors.background.beige,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.border.default,
  },
  stepDotActive: { backgroundColor: Colors.orange.dark, borderColor: Colors.orange.dark },
  stepNum: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: Colors.text.secondary },
  stepNumActive: { color: '#fff' },
  stepLine: { width: 24, height: 2, backgroundColor: Colors.border.default, marginHorizontal: 3 },
  stepLineActive: { backgroundColor: Colors.orange.dark },
  container: { flex: 1 },
  scrollContent: { padding: Spacing.xl, paddingBottom: Spacing['4xl'] },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.md },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  sectionTitleSecondary: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.text.secondary },
  fieldLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.medium, color: Colors.text.primary, marginBottom: 6 },
  modeRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg },
  modeCard: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    paddingVertical: 12, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.border.default,
    backgroundColor: '#fff',
  },
  modeCardActive: { backgroundColor: Colors.orange.dark, borderColor: Colors.orange.dark },
  modeCardText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text.secondary },
  modeCardTextActive: { color: '#fff' },
  emptyGoods: {
    alignItems: 'center', padding: Spacing.xl,
    backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl,
    borderWidth: 1, borderColor: Colors.border.light, borderStyle: 'dashed',
    marginBottom: Spacing.lg,
  },
  emptyGoodsTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, marginTop: Spacing.sm, color: Colors.text.primary },
  emptyGoodsSub: { fontSize: FontSize.sm, color: Colors.text.secondary, textAlign: 'center', marginTop: 4 },
  goodCard: {
    backgroundColor: Colors.background.peach, padding: Spacing.base,
    borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.orange.light,
  },
  goodCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  unBadge: { alignSelf: 'flex-start', backgroundColor: Colors.orange.dark, paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.sm },
  unText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  goodName: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text.primary },
  classPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.sm },
  classPillText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  gePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.sm, backgroundColor: '#fff' },
  gePillText: { fontSize: FontSize.xs, fontWeight: FontWeight.medium, color: Colors.text.secondary },
  addGoodBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: Spacing.sm, paddingVertical: Spacing.md,
    borderRadius: Radius.xl, borderWidth: 1.5, borderColor: Colors.orange.dark,
    borderStyle: 'dashed', marginTop: Spacing.sm,
  },
  addGoodText: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.orange.dark },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: Spacing.md },
  rolePill: {
    paddingHorizontal: Spacing.md, paddingVertical: 6,
    borderRadius: Radius.full, borderWidth: 1, borderColor: Colors.border.default,
    backgroundColor: '#fff',
  },
  rolePillActive: { backgroundColor: Colors.orange.dark, borderColor: Colors.orange.dark },
  rolePillText: { fontSize: FontSize.xs, fontWeight: FontWeight.semibold, color: Colors.text.secondary },
  rolePillTextActive: { color: '#fff' },
  summaryBlock: { backgroundColor: Colors.ui.cardBg, borderRadius: Radius.xl, padding: Spacing.base, borderWidth: 1, borderColor: Colors.border.light, marginTop: Spacing.lg },
  summaryTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary },
  summaryItem: { fontSize: FontSize.sm, color: Colors.text.secondary, lineHeight: 22 },
  footer: { padding: Spacing.xl, backgroundColor: Colors.background.cream, borderTopWidth: 1, borderTopColor: Colors.border.light },
});
