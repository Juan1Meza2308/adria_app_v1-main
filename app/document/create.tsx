import React from 'react';
import { useRouter } from 'expo-router';
import { Alert } from 'react-native';
import DocumentWizard, { wizardFormToDocument } from '../../components/documents/DocumentWizard';
import { useDocumentStore } from '../../store/documentStore';

export default function CreateDocumentScreen() {
  const router = useRouter();
  const { createDocument } = useDocumentStore();

  return (
    <DocumentWizard
      mode="create"
      onCancel={() => router.back()}
      onSubmit={async (form, goods) => {
        const payload = wizardFormToDocument(form);
        await createDocument(payload, goods);
        Alert.alert('Éxito', 'Documento creado correctamente', [
          { text: 'Aceptar', onPress: () => router.replace('/(tabs)/documents') },
        ]);
      }}
    />
  );
}
