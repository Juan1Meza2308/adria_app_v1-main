import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';

import DocumentWizard, {
  documentToWizardForm,
  wizardFormToDocument,
  WizardFormState,
} from '../../../components/documents/DocumentWizard';
import { useDocumentStore } from '../../../store/documentStore';
import { TransportDocument, DangerousGood } from '../../../types/document';
import { Colors } from '../../../constants/colors';
import googlePlacesService from '../../../services/googlePlacesService';
import { hasValidCoordinates } from '../../../utils/coordinateUtils';

export default function EditDocumentScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getDocumentById, updateDocument } = useDocumentStore();

  const [loading, setLoading] = useState(true);
  const [initialForm, setInitialForm] = useState<WizardFormState | null>(null);
  const [initialGoods, setInitialGoods] = useState<Omit<DangerousGood, 'id'>[]>([]);
  const [doc, setDoc] = useState<TransportDocument | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const found = await getDocumentById(id);
        if (!found) {
          Alert.alert('Documento no encontrado', '', [{ text: 'Aceptar', onPress: () => router.back() }]);
          return;
        }
        if (!['draft', 'pending'].includes(found.status)) {
          Alert.alert(
            'No se puede editar',
            'Este documento está firmado o despachado y no admite cambios.',
            [{ text: 'Aceptar', onPress: () => router.back() }]
          );
          return;
        }
        setDoc(found);
        const form = documentToWizardForm(found);

        // Auto-geocode si el documento carece de coordenadas pero tiene direcciones
        // (caso típico: documento creado con IA antes de que PlaceAutocomplete validara coords).
        const needsOrigin = !hasValidCoordinates(form.originLat, form.originLng) && !!form.shipperAddress;
        const needsDest = !hasValidCoordinates(form.destinationLat, form.destinationLng) && !!form.consigneeAddress;
        if (googlePlacesService.isAvailable() && (needsOrigin || needsDest)) {
          const [origin, dest] = await Promise.all([
            needsOrigin
              ? googlePlacesService.geocodeAddress(`${form.shipperAddress}, ${form.shipperCity}`)
              : null,
            needsDest
              ? googlePlacesService.geocodeAddress(`${form.consigneeAddress}, ${form.consigneeCity}`)
              : null,
          ]);
          if (origin) {
            form.originLat = origin.latitude;
            form.originLng = origin.longitude;
          }
          if (dest) {
            form.destinationLat = dest.latitude;
            form.destinationLng = dest.longitude;
          }
        }

        setInitialForm(form);
        setInitialGoods(
          found.dangerousGoods.map((g) => ({
            unNumber: g.unNumber,
            name: g.name,
            classDivision: g.classDivision,
            packingGroup: g.packingGroup,
            quantity: g.quantity,
            unit: g.unit,
            numberOfPackages: g.numberOfPackages,
            packagingType: g.packagingType,
            netWeight: g.netWeight,
            grossWeight: g.grossWeight,
            weight: g.weight,
            flashPoint: g.flashPoint,
            segregationGroup: g.segregationGroup,
            emsCode: g.emsCode,
          }))
        );
      } catch (e: any) {
        Alert.alert('Error', e.message ?? 'No se pudo cargar el documento.', [
          { text: 'Aceptar', onPress: () => router.back() },
        ]);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading || !initialForm || !doc) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={Colors.orange.dark} />
      </View>
    );
  }

  return (
    <DocumentWizard
      mode="edit"
      headerTitle="Editar Documento"
      initialForm={initialForm}
      initialGoods={initialGoods}
      onCancel={() => router.back()}
      onSubmit={async (form, goods) => {
        const payload = wizardFormToDocument(form);
        await updateDocument(doc.id, payload, goods);
        Alert.alert('Guardado', 'Documento actualizado correctamente', [
          { text: 'Aceptar', onPress: () => router.back() },
        ]);
      }}
    />
  );
}

const styles = StyleSheet.create({
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background.cream },
});
