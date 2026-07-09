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
import {
  ChevronLeft,
  Camera,
  FileText,
  CheckCircle2,
  MapPin,
  Flag,
  Package,
  Plus,
  Trash2,
  Sparkles,
  TriangleAlert as AlertTriangle,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';
import PlaceAutocomplete from '../../components/ui/PlaceAutocomplete';
import UNSelectorModal, { getClassColor } from '../../components/documents/UNSelectorModal';
import { UNMaterial } from '../../services/unMaterialsService';
import googlePlacesService, { Place } from '../../services/googlePlacesService';
import { cloudFunctions } from '../../lib/firebase';
import { useAuthStore } from '../../store/authStore';
import { useDocumentStore } from '../../store/documentStore';
import { useDigitizationDraft } from '../../store/digitizationDraftStore';
import { DangerousGood } from '../../types/document';
import { hasValidCoordinates } from '../../utils/coordinateUtils';

// El backend (extractDocumentData.ts) está provisionado con timeoutSeconds: 180
// y usa gemini-2.5-pro (más lento, hasta 10 páginas por llamada). 90s dejaba
// muy poco margen para documentos multi-página y podía cortar la conexión
// aunque el backend terminara bien; lo acercamos al límite real del backend.
const extractDocumentFn = cloudFunctions.httpsCallable('extractDocumentData', { timeout: 170000 });

interface ExtractedGood {
  unNumber: string;
  properShippingName: string;
  classDivision: string;
  packingGroup?: string;
  quantity: number;
  unit: string;
  numberOfPackages?: number;
  packagingType?: string;
  // Clasificación ADR adicional (REQ-1/2)
  isMarinePollutant?: boolean;
  isLimitedQuantity?: boolean;
  limitedQuantity?: string;
}

interface ExtractedData {
  shipperName: string;
  shipperAddress: string;
  shipperCity: string;
  shipperContact: string;
  originLat: number;
  originLng: number;
  consigneeName: string;
  consigneeAddress: string;
  consigneeCity: string;
  consigneeContact: string;
  destinationLat: number;
  destinationLng: number;
  transportDate: string;
  vehiclePlate: string;
  driverName: string;
  driverPhone: string;
  driverAdrCertificate: string;
  dangerousGoods: ExtractedGood[];
  confidence: number;
}

export default function DigitizeReviewScreen() {
  const router = useRouter();
  const { documentId } = useLocalSearchParams<{ documentId?: string }>();

  const { user, profile, driver } = useAuthStore();
  const { createDocument } = useDocumentStore();
  const { pages, reset: resetDraft } = useDigitizationDraft();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [data, setData] = useState<ExtractedData | null>(null);
  const [showUNModal, setShowUNModal] = useState(false);
  const [activePageIdx, setActivePageIdx] = useState(0);

  useEffect(() => {
    if (pages.length > 0) {
      runExtraction();
    } else {
      // Si no hay páginas en el draft, volvemos a la cámara.
      router.replace({ pathname: '/document/digitize' as any, params: { documentId } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runExtraction = async () => {
    setLoading(true);
    try {
      const result = await extractDocumentFn({
        imageBase64List: pages,
        mimeType: 'image/jpeg',
        driverId: user?.id || 'unknown',
        documentId: documentId ?? null,
      });

      const raw = result.data as any;

      const extracted: ExtractedData = {
        shipperName: raw.shipperName ?? '',
        shipperAddress: raw.shipperAddress ?? '',
        shipperCity: raw.shipperCity ?? '',
        shipperContact: raw.shipperContact ?? '',
        originLat: 0,
        originLng: 0,
        consigneeName: raw.consigneeName ?? '',
        consigneeAddress: raw.consigneeAddress ?? '',
        consigneeCity: raw.consigneeCity ?? '',
        consigneeContact: raw.consigneeContact ?? '',
        destinationLat: 0,
        destinationLng: 0,
        transportDate: raw.transportDate ?? new Date().toISOString().split('T')[0],
        vehiclePlate: raw.vehiclePlate ?? '',
        driverName: raw.driverName ?? profile?.fullName ?? '',
        driverPhone: raw.driverPhone ?? profile?.phone ?? '',
        driverAdrCertificate: raw.driverAdrCertificate ?? driver?.adrCertNumber ?? '',
        dangerousGoods: (raw.dangerousGoods ?? []).map((g: any) => ({
          unNumber: String(g.unNumber ?? '').replace(/^UN\s*/i, ''),
          properShippingName: g.properShippingName ?? '',
          classDivision: g.classDivision ?? '',
          packingGroup: g.packingGroup ?? undefined,
          quantity: Number(g.quantity) || 0,
          unit: g.unit ?? 'kg',
          numberOfPackages: g.numberOfPackages ?? undefined,
          packagingType: g.packagingType ?? undefined,
        })),
        confidence: Number(raw.confidence) || 0.5,
      };

      setData(extracted);
      // No bloqueamos la UI: disparamos geocoding en paralelo para que el usuario
      // pueda empezar a revisar mientras las coordenadas se resuelven solas.
      void autoGeocodeExtracted(extracted);
    } catch (error: any) {
      console.error('Error extracting document:', error);

      // Mapear el error a un mensaje útil para el conductor.
      // Los errores de Cloud Functions llegan con 'code' (ej: 'functions/internal')
      // y 'message' con el detalle.
      const code: string = error?.code ?? '';
      let title = 'Error de extracción';
      let detail = 'No se pudo procesar el documento. Intenta con una foto más clara.';

      if (code.includes('deadline-exceeded') || code.includes('timeout') || error?.message?.includes('timeout')) {
        title = 'Tiempo agotado';
        detail = 'La IA tardó demasiado en procesar el documento. Verifica tu conexión y vuelve a intentarlo.';
      } else if (code.includes('unauthenticated')) {
        title = 'Sesión caducada';
        detail = 'Tu sesión expiró. Cierra sesión y vuelve a entrar para continuar.';
      } else if (code.includes('unavailable') || code.includes('network')) {
        title = 'Sin conexión';
        detail = 'No se pudo contactar con el servidor. Revisa tu conexión a internet.';
      } else if (error?.message) {
        detail = error.message;
      }

      Alert.alert(
        title,
        detail,
        [
          { text: 'Editar manualmente', onPress: () => initEmpty() },
          { text: 'Nueva foto', onPress: handleRetake },
        ],
      );
    } finally {
      setLoading(false);
    }
  };

  const initEmpty = () => {
    setData({
      shipperName: '',
      shipperAddress: '',
      shipperCity: '',
      shipperContact: '',
      originLat: 0,
      originLng: 0,
      consigneeName: '',
      consigneeAddress: '',
      consigneeCity: '',
      consigneeContact: '',
      destinationLat: 0,
      destinationLng: 0,
      transportDate: new Date().toISOString().split('T')[0],
      vehiclePlate: '',
      driverName: profile?.fullName ?? '',
      driverPhone: profile?.phone ?? '',
      driverAdrCertificate: driver?.adrCertNumber ?? '',
      dangerousGoods: [],
      confidence: 0,
    });
  };

  const handleRetake = () => {
    router.replace({ pathname: '/document/digitize' as any, params: { documentId } });
  };

  /**
   * Auto-geocodifica las direcciones extraídas por la IA para rellenar lat/lng sin
   * que el conductor tenga que buscar manualmente. Si falla, la UI de PlaceAutocomplete
   * queda como fallback manual.
   */
  const autoGeocodeExtracted = async (extracted: ExtractedData) => {
    if (!googlePlacesService.isAvailable()) return;

    const shipperQuery = [extracted.shipperAddress, extracted.shipperCity]
      .filter(Boolean)
      .join(', ');
    const consigneeQuery = [extracted.consigneeAddress, extracted.consigneeCity]
      .filter(Boolean)
      .join(', ');

    setGeocoding(true);
    try {
      const [originPlace, destPlace] = await Promise.all([
        shipperQuery ? googlePlacesService.geocodeAddress(shipperQuery) : Promise.resolve(null),
        consigneeQuery ? googlePlacesService.geocodeAddress(consigneeQuery) : Promise.resolve(null),
      ]);

      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          originLat: originPlace?.latitude ?? prev.originLat,
          originLng: originPlace?.longitude ?? prev.originLng,
          shipperAddress: originPlace?.address ?? prev.shipperAddress,
          shipperCity: originPlace?.city || prev.shipperCity,
          destinationLat: destPlace?.latitude ?? prev.destinationLat,
          destinationLng: destPlace?.longitude ?? prev.destinationLng,
          consigneeAddress: destPlace?.address ?? prev.consigneeAddress,
          consigneeCity: destPlace?.city || prev.consigneeCity,
        };
      });
    } catch (err) {
      console.warn('[digitize-review] auto-geocode error:', err);
    } finally {
      setGeocoding(false);
    }
  };

  const update = <K extends keyof ExtractedData>(field: K, value: ExtractedData[K]) => {
    setData((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleOriginPlace = (place: Place) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            shipperAddress: place.address,
            shipperCity: place.city || prev.shipperCity,
            originLat: place.latitude,
            originLng: place.longitude,
          }
        : prev,
    );
  };

  const handleDestinationPlace = (place: Place) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            consigneeAddress: place.address,
            consigneeCity: place.city || prev.consigneeCity,
            destinationLat: place.latitude,
            destinationLng: place.longitude,
          }
        : prev,
    );
  };

  const updateGood = (index: number, patch: Partial<ExtractedGood>) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            dangerousGoods: prev.dangerousGoods.map((g, i) => (i === index ? { ...g, ...patch } : g)),
          }
        : prev,
    );
  };

  const removeGood = (index: number) => {
    setData((prev) =>
      prev
        ? { ...prev, dangerousGoods: prev.dangerousGoods.filter((_, i) => i !== index) }
        : prev,
    );
  };

  const addGoodFromUNMaterial = (material: UNMaterial) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            dangerousGoods: [
              ...prev.dangerousGoods,
              {
                unNumber: String(material.unNumber),
                properShippingName: material.name,
                classDivision: material.class,
                packingGroup: material.packingGroup ?? undefined,
                quantity: 1,
                unit: 'kg',
                numberOfPackages: 1,
                isMarinePollutant: material.isMarinePollutant,
              },
            ],
          }
        : prev,
    );
  };

  const validate = (): string | null => {
    if (!data) return 'Sin datos para guardar.';
    if (!data.shipperName.trim()) return 'El nombre del expedidor (origen) es obligatorio.';
    if (!data.shipperAddress.trim()) return 'La dirección de origen es obligatoria.';
    if (!hasValidCoordinates(data.originLat, data.originLng)) {
      return 'Selecciona la dirección de ORIGEN desde el buscador para obtener la ubicación exacta.';
    }
    if (!data.consigneeName.trim()) return 'El nombre del destinatario es obligatorio.';
    if (!data.consigneeAddress.trim()) return 'La dirección de destino es obligatoria.';
    if (!hasValidCoordinates(data.destinationLat, data.destinationLng)) {
      return 'Selecciona la dirección de DESTINO desde el buscador para obtener la ubicación exacta.';
    }
    if (data.dangerousGoods.length === 0) return 'Añade al menos una mercancía peligrosa.';
    const badGood = data.dangerousGoods.find((g) => !g.unNumber || !g.properShippingName || !g.classDivision);
    if (badGood) return 'Cada mercancía debe tener UN, nombre y clase.';
    return null;
  };

  const handleSave = async () => {
    if (!data) return;
    if (!user) {
      Alert.alert('Error', 'No hay usuario autenticado');
      return;
    }
    const err = validate();
    if (err) {
      Alert.alert('Revisa los datos', err);
      return;
    }

    // Confirmación obligatoria: la IA puede equivocarse y el conductor es el responsable legal.
    const confirmed = await new Promise<boolean>((resolve) => {
      Alert.alert(
        'Confirma antes de guardar',
        'La IA puede cometer errores. ¿Has revisado que origen, destino, matrícula y mercancías están correctos?',
        [
          { text: 'Volver a revisar', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Sí, todo correcto', style: 'default', onPress: () => resolve(true) },
        ],
      );
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      const goods: Omit<DangerousGood, 'id'>[] = data.dangerousGoods.map((g) => ({
        unNumber: g.unNumber,
        name: g.properShippingName,
        classDivision: g.classDivision,
        packingGroup: g.packingGroup,
        quantity: g.quantity,
        unit: g.unit,
        numberOfPackages: g.numberOfPackages,
        packagingType: g.packagingType,
        isMarinePollutant: g.isMarinePollutant ?? false,
        isLimitedQuantity: g.isLimitedQuantity ?? false,
        limitedQuantity: g.limitedQuantity,
      }));

      await createDocument(
        {
          transportMode: 'road',
          expeditor: {
            name: data.shipperName,
            address: data.shipperAddress,
            city: data.shipperCity,
            country: 'ES',
            contactName: data.shipperContact || undefined,
            lat: data.originLat,
            lng: data.originLng,
          },
          recipient: {
            name: data.consigneeName,
            address: data.consigneeAddress,
            city: data.consigneeCity,
            country: 'ES',
            contactName: data.consigneeContact || undefined,
            lat: data.destinationLat,
            lng: data.destinationLng,
          },
          originLat: data.originLat,
          originLng: data.originLng,
          destinationLat: data.destinationLat,
          destinationLng: data.destinationLng,
          vehiclePlate: data.vehiclePlate || undefined,
          transportDate: data.transportDate || new Date().toISOString().split('T')[0],
        },
        goods,
        {
          imageBase64List: pages,
          aiExtractionConfidence: data.confidence,
        },
      );

      resetDraft();
      Alert.alert(
        'Documento creado',
        `Documento guardado con ${pages.length} página${pages.length > 1 ? 's' : ''} adjunta${pages.length > 1 ? 's' : ''}.`,
        [{ text: 'Ver documentos', onPress: () => router.replace('/(tabs)/documents') }],
      );
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo guardar el documento.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.root, styles.centered]}>
        <Sparkles color={Colors.orange.dark} size={32} />
        <ActivityIndicator color={Colors.orange.dark} size="large" style={{ marginTop: Spacing.sm }} />
        <Text style={styles.loadingTitle}>Procesando con IA...</Text>
        <Text style={styles.loadingSub}>
          {pages.length > 1
            ? `Analizando ${pages.length} páginas y extrayendo origen, destino y mercancías.`
            : 'Extrayendo origen, destino y mercancías del documento ADR.'}
        </Text>
      </View>
    );
  }

  const activePhotoUri =
    pages[activePageIdx] ? `data:image/jpeg;base64,${pages[activePageIdx]}` : null;
  const confidence = data?.confidence ?? 0;
  const confidenceColor = confidence >= 0.7 ? Colors.status.success : Colors.status.warning;
  const confidenceBg = confidence >= 0.7 ? Colors.status.successBg : Colors.status.warningBg;

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Revisar documento</Text>
      </SafeAreaView>

      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {/* PHOTO PREVIEW (adjunto al documento) */}
          {activePhotoUri && (
            <View style={styles.photoBlock}>
              <Image source={{ uri: activePhotoUri }} style={styles.photo} resizeMode="cover" />
              <View style={styles.photoOverlay}>
                <View style={styles.photoBadge}>
                  <Camera color="#fff" size={12} />
                  <Text style={styles.photoBadgeText}>
                    Pág {activePageIdx + 1} / {pages.length}
                  </Text>
                </View>
                <TouchableOpacity style={styles.retakeChip} onPress={handleRetake} activeOpacity={0.85}>
                  <Camera color={Colors.orange.dark} size={14} />
                  <Text style={styles.retakeChipText}>Re-escanear</Text>
                </TouchableOpacity>
              </View>
              {/* Page selector */}
              {pages.length > 1 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.pageSelector}
                  contentContainerStyle={styles.pageSelectorContent}
                >
                  {pages.map((b64, i) => (
                    <TouchableOpacity
                      key={i}
                      onPress={() => setActivePageIdx(i)}
                      style={[
                        styles.pageThumbWrap,
                        activePageIdx === i && styles.pageThumbWrapActive,
                      ]}
                      activeOpacity={0.7}
                    >
                      <Image
                        source={{ uri: `data:image/jpeg;base64,${b64}` }}
                        style={styles.pageThumb}
                      />
                      <Text style={styles.pageThumbNum}>{i + 1}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          )}

          {/* DISCLAIMER OBLIGATORIO IA */}
          {data && (
            <View style={styles.iaDisclaimer}>
              <AlertTriangle color={Colors.status.warning} size={20} />
              <View style={{ flex: 1 }}>
                <Text style={styles.iaDisclaimerTitle}>La IA puede cometer errores</Text>
                <Text style={styles.iaDisclaimerText}>
                  Revisa SIEMPRE que origen, destino, matrícula y mercancías estén
                  correctos antes de guardar. Tu firma certifica la información.
                </Text>
              </View>
            </View>
          )}

          {/* CONFIDENCE BANNER */}
          {data && confidence > 0 && (
            <View style={[styles.confidenceBanner, { backgroundColor: confidenceBg }]}>
              <CheckCircle2 color={confidenceColor} size={18} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.confidenceTitle, { color: confidenceColor }]}>
                  Extracción IA · {Math.round(confidence * 100)}%
                </Text>
                <Text style={styles.confidenceSub}>
                  {confidence < 0.7
                    ? 'Confianza baja: revisa con especial atención cada campo.'
                    : 'Confirma que la información extraída coincide con el documento original.'}
                </Text>
              </View>
            </View>
          )}

          {/* GEOCODING STATUS */}
          {geocoding && (
            <View style={styles.geocodeBanner}>
              <ActivityIndicator size="small" color={Colors.status.info} />
              <Text style={styles.geocodeText}>Resolviendo coordenadas de origen y destino…</Text>
            </View>
          )}

          {data && (
            <>
              {/* ORIGEN */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.sectionIcon, { backgroundColor: Colors.background.peach }]}>
                    <Flag color={Colors.orange.dark} size={16} />
                  </View>
                  <Text style={styles.sectionTitle}>Origen</Text>
                </View>
                <FormField
                  label="Nombre / Empresa"
                  value={data.shipperName}
                  onChangeText={(v) => update('shipperName', v)}
                  placeholder="Expedidor"
                  required
                />
                <PlaceAutocomplete
                  label="Dirección (con ubicación)"
                  value={data.shipperAddress}
                  onInputChange={(v) => update('shipperAddress', v)}
                  onSelect={handleOriginPlace}
                  selectedCoords={
                    hasValidCoordinates(data.originLat, data.originLng)
                      ? { lat: data.originLat, lng: data.originLng }
                      : null
                  }
                  placeholder="Busca calle, ciudad..."
                  required
                />
                <FormField
                  label="Contacto (opcional)"
                  value={data.shipperContact}
                  onChangeText={(v) => update('shipperContact', v)}
                />
              </View>

              {/* DESTINO */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.sectionIcon, { backgroundColor: Colors.status.infoBg }]}>
                    <MapPin color={Colors.status.info} size={16} />
                  </View>
                  <Text style={styles.sectionTitle}>Destino</Text>
                </View>
                <FormField
                  label="Nombre / Empresa"
                  value={data.consigneeName}
                  onChangeText={(v) => update('consigneeName', v)}
                  placeholder="Destinatario"
                  required
                />
                <PlaceAutocomplete
                  label="Dirección (con ubicación)"
                  value={data.consigneeAddress}
                  onInputChange={(v) => update('consigneeAddress', v)}
                  onSelect={handleDestinationPlace}
                  selectedCoords={
                    hasValidCoordinates(data.destinationLat, data.destinationLng)
                      ? { lat: data.destinationLat, lng: data.destinationLng }
                      : null
                  }
                  placeholder="Busca calle, ciudad..."
                  required
                />
                <FormField
                  label="Contacto (opcional)"
                  value={data.consigneeContact}
                  onChangeText={(v) => update('consigneeContact', v)}
                />
              </View>

              {/* MERCANCÍAS */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.sectionIcon, { backgroundColor: Colors.background.peach }]}>
                    <Package color={Colors.orange.dark} size={16} />
                  </View>
                  <Text style={styles.sectionTitle}>Mercancías ({data.dangerousGoods.length})</Text>
                </View>

                {data.dangerousGoods.length === 0 ? (
                  <View style={styles.emptyGoods}>
                    <Package color={Colors.text.tertiary} size={28} />
                    <Text style={styles.emptyGoodsTitle}>No se detectaron mercancías</Text>
                    <Text style={styles.emptyGoodsSub}>
                      Añádelas manualmente buscando por número UN.
                    </Text>
                  </View>
                ) : (
                  data.dangerousGoods.map((g, idx) => {
                    const clr = getClassColor(g.classDivision);
                    return (
                      <View key={idx} style={styles.goodCard}>
                        <View style={styles.goodHeader}>
                          <View style={styles.unBadge}>
                            <Text style={styles.unText}>UN {g.unNumber}</Text>
                          </View>
                          <View style={[styles.classPill, { backgroundColor: clr.bg }]}>
                            <Text style={[styles.classPillText, { color: clr.text }]}>
                              Clase {g.classDivision}
                            </Text>
                          </View>
                          {g.packingGroup ? (
                            <View style={styles.gePill}>
                              <Text style={styles.gePillText}>GE {g.packingGroup}</Text>
                            </View>
                          ) : null}
                          <TouchableOpacity
                            onPress={() => removeGood(idx)}
                            style={styles.removeBtn}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Trash2 color={Colors.status.error} size={16} />
                          </TouchableOpacity>
                        </View>
                        <FormField
                          label="Nombre (proper shipping name)"
                          value={g.properShippingName}
                          onChangeText={(v) => updateGood(idx, { properShippingName: v })}
                          placeholder="Ej: Gasolina"
                        />
                        <View style={styles.row}>
                          <View style={styles.col}>
                            <FormField
                              label="Cantidad"
                              value={String(g.quantity ?? '')}
                              onChangeText={(v) => updateGood(idx, { quantity: Number(v) || 0 })}
                              keyboardType="numeric"
                            />
                          </View>
                          <View style={styles.col}>
                            <FormField
                              label="Unidad"
                              value={g.unit}
                              onChangeText={(v) => updateGood(idx, { unit: v })}
                              placeholder="kg, L"
                            />
                          </View>
                        </View>
                        <View style={styles.row}>
                          <View style={styles.col}>
                            <FormField
                              label="Bultos"
                              value={String(g.numberOfPackages ?? '')}
                              onChangeText={(v) =>
                                updateGood(idx, {
                                  numberOfPackages: v ? Number(v) : undefined,
                                })
                              }
                              keyboardType="numeric"
                            />
                          </View>
                          <View style={styles.col}>
                            <FormField
                              label="Embalaje"
                              value={g.packagingType ?? ''}
                              onChangeText={(v) => updateGood(idx, { packagingType: v })}
                              placeholder="Bidón, IBC..."
                            />
                          </View>
                        </View>
                        <View style={styles.flagsRow}>
                          <TouchableOpacity
                            style={styles.flagToggle}
                            onPress={() =>
                              updateGood(idx, { isMarinePollutant: !g.isMarinePollutant })
                            }
                            activeOpacity={0.7}
                          >
                            <View style={[styles.checkbox, g.isMarinePollutant && styles.checkboxOn]}>
                              {g.isMarinePollutant ? <Text style={styles.checkboxMark}>✓</Text> : null}
                            </View>
                            <Text style={styles.flagLabel}>Contaminante del mar</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.flagToggle}
                            onPress={() =>
                              updateGood(idx, { isLimitedQuantity: !g.isLimitedQuantity })
                            }
                            activeOpacity={0.7}
                          >
                            <View style={[styles.checkbox, g.isLimitedQuantity && styles.checkboxOn]}>
                              {g.isLimitedQuantity ? <Text style={styles.checkboxMark}>✓</Text> : null}
                            </View>
                            <Text style={styles.flagLabel}>Cantidad limitada (LQ)</Text>
                          </TouchableOpacity>
                        </View>
                        {g.isLimitedQuantity ? (
                          <FormField
                            label="Detalle LQ (opcional)"
                            value={g.limitedQuantity ?? ''}
                            onChangeText={(v) => updateGood(idx, { limitedQuantity: v })}
                            placeholder="Ej: LQ 5 kg / embalaje"
                          />
                        ) : null}
                      </View>
                    );
                  })
                )}

                <TouchableOpacity
                  style={styles.addGoodBtn}
                  onPress={() => setShowUNModal(true)}
                  activeOpacity={0.8}
                >
                  <Plus color={Colors.orange.dark} size={18} />
                  <Text style={styles.addGoodText}>
                    {data.dangerousGoods.length === 0 ? 'Añadir mercancía' : 'Añadir otra mercancía'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* TRANSPORTE (compacto, opcional) */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.sectionIcon, { backgroundColor: Colors.background.beige }]}>
                    <FileText color={Colors.text.secondary} size={16} />
                  </View>
                  <Text style={styles.sectionTitle}>Transporte</Text>
                </View>
                <View style={styles.row}>
                  <View style={styles.col}>
                    <FormField
                      label="Fecha"
                      value={data.transportDate}
                      onChangeText={(v) => update('transportDate', v)}
                      placeholder="AAAA-MM-DD"
                    />
                  </View>
                  <View style={styles.col}>
                    <FormField
                      label="Matrícula"
                      value={data.vehiclePlate}
                      onChangeText={(v) => update('vehiclePlate', v.toUpperCase())}
                      placeholder="1234 ABC"
                    />
                  </View>
                </View>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.footer}>
        <AppButton
          label={saving ? 'Guardando...' : 'Guardar documento'}
          onPress={handleSave}
          isLoading={saving}
          fullWidth
          size="lg"
          icon={<FileText color="#fff" size={18} />}
        />
      </View>

      <UNSelectorModal
        visible={showUNModal}
        onClose={() => setShowUNModal(false)}
        onSelect={(m) => {
          addGoodFromUNMaterial(m);
          setShowUNModal(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  centered: { alignItems: 'center', justifyContent: 'center', padding: Spacing['3xl'], gap: Spacing.md },
  loadingTitle: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  loadingSub: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.cream,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  backBtn: { padding: Spacing.xs, marginRight: Spacing.xs },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  container: { flex: 1 },
  scrollContent: { padding: Spacing.base, paddingBottom: Spacing['4xl'], gap: Spacing.md },

  photoBlock: {
    borderRadius: Radius.xl,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
  },
  photo: { width: '100%', height: 220 },
  photoOverlay: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  photoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  photoBadgeText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  retakeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  retakeChipText: { color: Colors.orange.dark, fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  pageSelector: {
    position: 'absolute',
    bottom: Spacing.sm,
    left: 0,
    right: 0,
    maxHeight: 60,
  },
  pageSelectorContent: {
    paddingHorizontal: Spacing.sm,
    gap: Spacing.sm,
  },
  pageThumbWrap: {
    width: 40,
    height: 52,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.6)',
    position: 'relative',
  },
  pageThumbWrapActive: {
    borderColor: Colors.orange.base,
    borderWidth: 3,
  },
  pageThumb: { width: '100%', height: '100%' },
  pageThumbNum: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    color: '#fff',
    fontSize: 10,
    fontWeight: FontWeight.bold,
    textShadowColor: '#000',
    textShadowRadius: 3,
  },

  confidenceBanner: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    alignItems: 'center',
  },
  confidenceTitle: { fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  confidenceSub: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2 },
  iaDisclaimer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.status.warningBg,
    borderWidth: 1,
    borderColor: Colors.status.warningBorder,
    alignItems: 'flex-start',
  },
  iaDisclaimerTitle: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    color: Colors.status.warning,
  },
  iaDisclaimerText: {
    fontSize: FontSize.xs,
    color: Colors.text.primary,
    marginTop: 4,
    lineHeight: 18,
  },
  geocodeBanner: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    alignItems: 'center',
    backgroundColor: Colors.status.infoBg,
    borderWidth: 1,
    borderColor: Colors.status.infoBorder,
  },
  geocodeText: { fontSize: FontSize.xs, color: Colors.status.info, fontWeight: FontWeight.medium, flex: 1 },

  sectionCard: {
    backgroundColor: Colors.background.white,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },
  sectionIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary },

  row: { flexDirection: 'row', gap: Spacing.sm },
  col: { flex: 1 },
  flagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md, marginTop: Spacing.xs },
  flagToggle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    borderColor: Colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  checkboxOn: { backgroundColor: Colors.orange.dark, borderColor: Colors.orange.dark },
  checkboxMark: { color: '#fff', fontSize: 13, fontWeight: FontWeight.bold, lineHeight: 16 },
  flagLabel: { fontSize: FontSize.sm, color: Colors.text.primary, fontWeight: FontWeight.medium },

  emptyGoods: {
    alignItems: 'center',
    padding: Spacing.lg,
    backgroundColor: Colors.background.cream,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border.light,
    borderStyle: 'dashed',
    gap: 4,
    marginBottom: Spacing.sm,
  },
  emptyGoodsTitle: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.text.primary, marginTop: 4 },
  emptyGoodsSub: { fontSize: FontSize.xs, color: Colors.text.secondary, textAlign: 'center' },

  goodCard: {
    backgroundColor: Colors.background.peach,
    padding: Spacing.base,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.orange.light,
    marginBottom: Spacing.sm,
  },
  goodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: Spacing.sm,
  },
  unBadge: {
    backgroundColor: Colors.orange.dark,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  unText: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  classPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.sm },
  classPillText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  gePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.sm, backgroundColor: '#fff' },
  gePillText: { fontSize: FontSize.xs, fontWeight: FontWeight.medium, color: Colors.text.secondary },
  removeBtn: { marginLeft: 'auto', padding: 4 },

  addGoodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    borderRadius: Radius.xl,
    borderWidth: 1.5,
    borderColor: Colors.orange.dark,
    borderStyle: 'dashed',
    marginTop: Spacing.sm,
  },
  addGoodText: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.orange.dark },

  footer: {
    padding: Spacing.base,
    backgroundColor: Colors.background.cream,
    borderTopWidth: 1,
    borderTopColor: Colors.border.light,
  },
});
