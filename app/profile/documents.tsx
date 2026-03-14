import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, FileText, CheckCircle2, AlertTriangle, UploadCloud } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import AppButton from '../../components/ui/AppButton';

const MOCK_DOCS = [
  { id: '1', name: 'Permiso de Conducir (C/E)', expiry: '2028-05-12', valid: true },
  { id: '2', name: 'Certificado ADR', expiry: '2025-01-10', valid: false }, // Caducado
  { id: '3', name: 'CAP (Cualificador)', expiry: '2029-11-20', valid: true },
];

export default function ProfileDocumentsScreen() {
  const router = useRouter();

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Habilitaciones y Títulos</Text>
      </SafeAreaView>

      <FlatList
        data={MOCK_DOCS}
        contentContainerStyle={styles.scrollContent}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={[styles.docCard, !item.valid && styles.docCardError]}>
            <View style={styles.docInfo}>
              <Text style={styles.docName}>{item.name}</Text>
              <Text style={styles.docSub}>Vencimiento: {new Date(item.expiry).toLocaleDateString()}</Text>
            </View>
            <View style={styles.statusBox}>
              {item.valid ? (
                <>
                  <CheckCircle2 color={Colors.status.success} size={20} />
                  <Text style={styles.statusOkText}>Al día</Text>
                </>
              ) : (
                <>
                  <AlertTriangle color={Colors.status.error} size={20} />
                  <Text style={styles.statusErrorText}>Vencido</Text>
                </>
              )}
            </View>
          </View>
        )}

        ListFooterComponent={
          <View style={styles.uploadBox}>
            <UploadCloud color={Colors.orange.dark} size={32} />
            <Text style={styles.uploadTitle}>Añadir documento</Text>
            <Text style={styles.uploadSub}>Sube tu revalidación o un título nuevo en formato PDF/JPG.</Text>
            <AppButton label="Subir archivo..." onPress={() => {}} size="sm" style={{ marginTop: Spacing.md }} />
          </View>
        }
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
  scrollContent: { padding: Spacing.lg, paddingBottom: Spacing['4xl'], gap: Spacing.md },
  docCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: Radius.lg, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border.light },
  docCardError: { borderColor: Colors.status.errorBorder, backgroundColor: Colors.status.errorBg },
  docInfo: { flex: 1 },
  docName: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary },
  docSub: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 4 },
  statusBox: { alignItems: 'center', justifyContent: 'center', marginLeft: Spacing.md },
  statusOkText: { fontSize: FontSize.xs, color: Colors.status.success, fontWeight: FontWeight.bold, marginTop: 4 },
  statusErrorText: { fontSize: FontSize.xs, color: Colors.status.error, fontWeight: FontWeight.bold, marginTop: 4 },
  uploadBox: { alignItems: 'center', backgroundColor: Colors.background.peach, padding: Spacing.xl, borderRadius: Radius.xl, borderWidth: 1, borderColor: Colors.orange.light, borderStyle: 'dashed', marginTop: Spacing.xl },
  uploadTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary, marginTop: Spacing.sm },
  uploadSub: { fontSize: FontSize.sm, color: Colors.text.secondary, textAlign: 'center', marginTop: 4 },
});
