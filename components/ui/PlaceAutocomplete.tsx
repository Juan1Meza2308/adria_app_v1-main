import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapPin, Search, X, Globe, Loader2, Crosshair } from 'lucide-react-native';
import * as Location from 'expo-location';
import googlePlacesService, { Place, PlacePrediction } from '../../services/googlePlacesService';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

interface PlaceAutocompleteProps {
  label: string;
  value: string;
  onSelect: (place: Place) => void;
  onInputChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  // Si el valor ya tiene coords asignadas (tras una selección previa), mostramos card de coords.
  selectedCoords?: { lat: number; lng: number } | null;
  error?: string;
}

/**
 * Equivalente funcional al web `PlaceAutocomplete.tsx`.
 * UX adaptada a nativo: tap en el input → abre modal con búsqueda. Al seleccionar predicción,
 * se consultan los details (lat/lng) y se devuelve un `Place`. Session token para billing.
 */
export default function PlaceAutocomplete({
  label,
  value,
  onSelect,
  onInputChange,
  placeholder = 'Buscar dirección...',
  required,
  selectedCoords,
  error,
}: PlaceAutocompleteProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [searching, setSearching] = useState(false);
  const [resolvingPlaceId, setResolvingPlaceId] = useState<string | null>(null);
  const [usingGPS, setUsingGPS] = useState(false);

  const isAvailable = useMemo(() => googlePlacesService.isAvailable(), []);

  // Sync external value into query when modal opens.
  useEffect(() => {
    if (modalOpen) setQuery(value);
  }, [modalOpen, value]);

  // Debounced search. Requiere >= 2 chars.
  useEffect(() => {
    if (!modalOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setPredictions([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const results = await googlePlacesService.searchPlaces(trimmed);
        setPredictions(results);
      } catch (e) {
        console.error('[PlaceAutocomplete] search error:', e);
        setPredictions([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query, modalOpen]);

  const handleSelect = async (pred: PlacePrediction) => {
    setResolvingPlaceId(pred.placeId);
    try {
      const details = await googlePlacesService.getPlaceDetails(pred.placeId);
      if (!details) {
        // Caso edge E02-EC3: devolvemos lo mínimo con lat/lng=0, el form bloqueará submit.
        onSelect({
          id: pred.placeId,
          name: pred.mainText,
          address: pred.secondaryText,
          city: '',
          postalCode: '',
          country: 'España',
          type: 'other',
          latitude: 0,
          longitude: 0,
          description: pred.description,
        });
      } else {
        const place: Place = {
          id: pred.placeId,
          name: details.name || pred.mainText,
          address: details.formattedAddress,
          city: details.formattedAddress.split(',').map((p) => p.trim())[1] ?? '',
          postalCode: (details.formattedAddress.match(/\b(\d{5})\b/) ?? [])[1] ?? '',
          country: 'España',
          type: 'other',
          latitude: details.lat,
          longitude: details.lng,
          description: pred.description,
        };
        onSelect(place);
      }
      onInputChange(pred.mainText);
      setModalOpen(false);
    } finally {
      setResolvingPlaceId(null);
    }
  };

  const openModal = () => setModalOpen(true);
  const closeModal = () => {
    setModalOpen(false);
    setPredictions([]);
  };

  /**
   * Fallback "estoy aquí": pide permiso de ubicación, captura GPS y hace reverse-geocode
   * para obtener una dirección legible. Útil cuando el OCR de la IA falló o cuando la
   * dirección extraída no existe en Google Places.
   */
  const handleUseCurrentLocation = async () => {
    setUsingGPS(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        // No bloqueamos: el usuario puede seguir tipeando manualmente.
        setUsingGPS(false);
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      // Reverse-geocode local (sin coste Places). Suele devolver street/city/region.
      let label = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
      let city = '';
      let postalCode = '';
      try {
        const rev = await Location.reverseGeocodeAsync({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        if (rev.length > 0) {
          const r = rev[0];
          const parts = [
            r.street && r.streetNumber ? `${r.street}, ${r.streetNumber}` : r.street,
            r.city ?? r.subregion,
          ].filter(Boolean);
          if (parts.length > 0) label = parts.join(', ');
          city = r.city ?? r.subregion ?? '';
          postalCode = r.postalCode ?? '';
        }
      } catch (e) {
        // reverseGeocode puede fallar en algunos dispositivos; mantenemos coords como label.
        console.warn('[PlaceAutocomplete] reverseGeocode falló:', e);
      }

      onSelect({
        id: `gps-${Date.now()}`,
        name: '',
        address: label,
        city,
        postalCode,
        country: 'España',
        type: 'other',
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        description: 'Mi ubicación actual',
      });
      onInputChange(label);
      setModalOpen(false);
    } catch (err) {
      console.error('[PlaceAutocomplete] GPS error:', err);
    } finally {
      setUsingGPS(false);
    }
  };

  return (
    <>
      <View style={styles.container}>
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>

        <TouchableOpacity onPress={openModal} activeOpacity={0.7}>
          <View style={[styles.input, error ? styles.inputError : null]}>
            <MapPin size={18} color={Colors.text.tertiary} />
            <Text style={[styles.inputText, !value && styles.placeholderText]} numberOfLines={1}>
              {value || placeholder}
            </Text>
          </View>
        </TouchableOpacity>

        {selectedCoords && selectedCoords.lat !== 0 && (
          <View style={styles.coordCard}>
            <MapPin size={12} color={Colors.status.info} />
            <Text style={styles.coordText}>
              📍 {selectedCoords.lat.toFixed(5)}, {selectedCoords.lng.toFixed(5)}
            </Text>
          </View>
        )}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {!isAvailable ? (
          <Text style={styles.warnText}>
            Google Places no está configurado. Las coordenadas no se rellenarán automáticamente.
          </Text>
        ) : null}
      </View>

      <Modal visible={modalOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeModal}>
        <SafeAreaView style={styles.modalRoot} edges={['top']}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>{label}</Text>
              <Text style={styles.modalSubtitle}>Busca por nombre, calle o ciudad</Text>
            </View>
            <TouchableOpacity onPress={closeModal} style={styles.modalClose} hitSlop={10}>
              <X color={Colors.text.primary} size={22} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchBox}>
            <Search color={Colors.text.tertiary} size={18} />
            <TextInput
              style={styles.searchInput}
              placeholder={placeholder}
              placeholderTextColor={Colors.text.tertiary}
              value={query}
              onChangeText={setQuery}
              autoFocus
              autoCorrect={false}
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
                <X color={Colors.text.tertiary} size={16} />
              </TouchableOpacity>
            )}
            {searching && <ActivityIndicator size="small" color={Colors.orange.dark} />}
          </View>

          <TouchableOpacity
            style={styles.gpsBtn}
            onPress={handleUseCurrentLocation}
            disabled={usingGPS}
            activeOpacity={0.7}
          >
            {usingGPS ? (
              <ActivityIndicator size="small" color={Colors.orange.dark} />
            ) : (
              <Crosshair color={Colors.orange.dark} size={16} />
            )}
            <Text style={styles.gpsBtnText}>
              {usingGPS ? 'Obteniendo GPS…' : 'Usar mi ubicación actual'}
            </Text>
          </TouchableOpacity>

          {predictions.length > 0 && (
            <View style={styles.resultsHeader}>
              <Text style={styles.resultsCount}>
                {predictions.length} resultado{predictions.length !== 1 ? 's' : ''}
              </Text>
              <View style={styles.providerBadge}>
                <Globe color={Colors.status.info} size={11} />
                <Text style={styles.providerText}>Google Places</Text>
              </View>
            </View>
          )}

          <FlatList
            data={predictions}
            keyExtractor={(item) => item.placeId}
            contentContainerStyle={styles.resultsList}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <MapPin color={Colors.text.tertiary} size={36} strokeWidth={1.5} />
                {query.trim().length < 2 ? (
                  <>
                    <Text style={styles.emptyTitle}>Empieza a escribir</Text>
                    <Text style={styles.emptyHint}>Necesitas al menos 2 caracteres</Text>
                  </>
                ) : !searching ? (
                  <>
                    <Text style={styles.emptyTitle}>Sin resultados</Text>
                    <Text style={styles.emptyHint}>
                      La IA pudo haber leído mal la dirección. Prueba con la calle o solo el nombre de la ciudad.
                    </Text>
                    <TouchableOpacity
                      style={styles.clearBtn}
                      onPress={() => setQuery('')}
                      activeOpacity={0.8}
                    >
                      <X color={Colors.orange.dark} size={14} />
                      <Text style={styles.clearBtnText}>Borrar y empezar de cero</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
            }
            renderItem={({ item }) => {
              const resolving = resolvingPlaceId === item.placeId;
              return (
                <TouchableOpacity
                  style={[styles.resultItem, resolving && styles.resultItemResolving]}
                  onPress={() => handleSelect(item)}
                  disabled={resolvingPlaceId !== null}
                  activeOpacity={0.7}
                >
                  <View style={styles.resultIcon}>
                    <MapPin color={Colors.status.info} size={16} />
                  </View>
                  <View style={styles.resultInfo}>
                    <Text style={styles.resultMain} numberOfLines={1}>
                      {item.mainText}
                    </Text>
                    <Text style={styles.resultSecondary} numberOfLines={1}>
                      {item.secondaryText}
                    </Text>
                  </View>
                  {resolving ? <Loader2 size={16} color={Colors.orange.dark} /> : null}
                </TouchableOpacity>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: Spacing.md },
  label: { fontSize: FontSize.sm, fontWeight: FontWeight.medium, color: Colors.text.primary, marginBottom: 6 },
  required: { color: Colors.status.error },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  inputError: { borderColor: Colors.status.error },
  inputText: { flex: 1, fontSize: FontSize.base, color: Colors.text.primary },
  placeholderText: { color: Colors.text.tertiary },
  coordCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.status.infoBg,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  coordText: { fontSize: FontSize.xs, color: Colors.status.info, fontWeight: FontWeight.medium },
  errorText: { fontSize: FontSize.xs, color: Colors.status.error, marginTop: 4 },
  warnText: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 4, fontStyle: 'italic' },

  modalRoot: { flex: 1, backgroundColor: Colors.background.cream },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  modalTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  modalSubtitle: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2 },
  modalClose: { padding: Spacing.xs },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    margin: Spacing.base,
    backgroundColor: '#fff',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  searchInput: { flex: 1, fontSize: FontSize.base, color: Colors.text.primary, paddingVertical: 4 },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.base,
    backgroundColor: Colors.background.peach,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.orange.light,
  },
  gpsBtnText: { color: Colors.orange.dark, fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: Spacing.md,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: Colors.background.peach,
    borderRadius: Radius.full,
  },
  clearBtnText: { color: Colors.orange.dark, fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
  },
  resultsCount: { fontSize: FontSize.xs, color: Colors.text.secondary, fontWeight: FontWeight.medium },
  providerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.status.infoBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  providerText: { fontSize: 10, color: Colors.status.info, fontWeight: FontWeight.semibold },
  resultsList: { paddingHorizontal: Spacing.base, paddingBottom: Spacing['4xl'], gap: Spacing.sm },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing['3xl'],
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyTitle: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.text.primary, textAlign: 'center', marginTop: Spacing.sm },
  emptyHint: { fontSize: FontSize.sm, color: Colors.text.secondary, textAlign: 'center' },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: '#fff',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  resultItemResolving: { opacity: 0.6 },
  resultIcon: {
    backgroundColor: Colors.status.infoBg,
    padding: Spacing.sm,
    borderRadius: Radius.md,
  },
  resultInfo: { flex: 1 },
  resultMain: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text.primary },
  resultSecondary: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2 },
});
