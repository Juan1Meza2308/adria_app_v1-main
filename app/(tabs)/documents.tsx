import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Search, Plus, FileText, ListFilter as Filter, ScanLine } from 'lucide-react-native';
import { useDocumentStore } from '../../store/documentStore';
import { useAuthStore } from '../../store/authStore';
import DocumentCard from '../../components/documents/DocumentCard';
import EmptyState from '../../components/ui/EmptyState';
import AppButton from '../../components/ui/AppButton';
import FeatureGate from '../../components/ui/FeatureGate';
import UpgradeModal from '../../components/ui/UpgradeModal';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { DocumentStatus } from '../../types/document';

const FILTERS: { label: string; value: 'all' | DocumentStatus }[] = [
  { label: 'Todos', value: 'all' },
  { label: 'Pendiente', value: 'pending' },
  { label: 'Firmado', value: 'signed' },
  { label: 'Enviado', value: 'dispatched' },
  { label: 'Completado', value: 'completed' },
];

export default function DocumentsScreen() {
  const router = useRouter();
  const { documents, fetchDocuments, isLoading, filter, setFilter, getFilteredDocuments } = useDocumentStore();
  const { driver } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (driver?.id && documents.length === 0) fetchDocuments(driver.id);
  }, [driver?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (driver?.id) await fetchDocuments(driver.id);
    setRefreshing(false);
  };

  const filteredDocs = getFilteredDocuments().filter((doc) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      doc.documentNumber.toLowerCase().includes(q) ||
      doc.expeditor.name.toLowerCase().includes(q) ||
      doc.recipient.name.toLowerCase().includes(q)
    );
  });

  const [showUpgrade, setShowUpgrade] = useState(false);

  return (
    <View style={styles.root}>
      <UpgradeModal 
        visible={showUpgrade} 
        onClose={() => setShowUpgrade(false)} 
        feature="documents"
      />
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Documentos</Text>
            <Text style={styles.subtitle}>{documents.length} documentos asignados</Text>
          </View>
          <View style={styles.headerActions}>
            <FeatureGate feature="documents" fallback={
              <>
                <AppButton
                  label="Escanear IA"
                  onPress={() => setShowUpgrade(true)}
                  size="sm"
                  variant="outline"
                  icon={<ScanLine color={Colors.orange.dark} size={14} />}
                />
                <AppButton
                  label="Nuevo"
                  onPress={() => setShowUpgrade(true)}
                  size="sm"
                  icon={<Plus color="#fff" size={14} />}
                />
              </>
            }>
              <AppButton
                label="Escanear IA"
                onPress={() => router.push('/document/digitize' as any)}
                size="sm"
                variant="outline"
                icon={<ScanLine color={Colors.orange.dark} size={14} />}
              />
              <AppButton
                label="Nuevo"
                onPress={() => router.push('/document/create')}
                size="sm"
                icon={<Plus color="#fff" size={14} />}
              />
            </FeatureGate>
          </View>
        </View>

        <View style={styles.searchBar}>
          <Search color={Colors.text.tertiary} size={16} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por número, expedidor..."
            placeholderTextColor={Colors.text.tertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={styles.clearText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>

      <View style={styles.filtersContainer}>
        <FlatList
          data={FILTERS}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersList}
          keyExtractor={(item) => item.value}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.filterChip, filter === item.value && styles.filterChipActive]}
              onPress={() => setFilter(item.value)}
            >
              <Text style={[styles.filterLabel, filter === item.value && styles.filterLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      <FlatList
        data={filteredDocs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.orange.dark} />}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.sm }} />}
        renderItem={({ item }) => (
          <DocumentCard
            document={item}
            onPress={() => router.push(`/document/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<FileText color={Colors.orange.dark} size={32} />}
            title={searchQuery ? 'Sin resultados' : 'Sin documentos'}
            message={searchQuery ? 'Intenta otra búsqueda.' : 'No tienes documentos asignados todavía.'}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background.cream,
  },
  header: {
    backgroundColor: Colors.background.cream,
    paddingHorizontal: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
    ...Shadow.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
  },
  headerActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  title: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  subtitle: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background.white,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1.5,
    borderColor: Colors.border.default,
  },
  searchInput: {
    flex: 1,
    fontSize: FontSize.base,
    color: Colors.text.primary,
    paddingVertical: 2,
  },
  clearText: {
    color: Colors.text.tertiary,
    fontSize: FontSize.sm,
  },
  filtersContainer: {
    backgroundColor: Colors.background.cream,
    paddingVertical: Spacing.sm,
  },
  filtersList: {
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.background.white,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  filterChipActive: {
    backgroundColor: Colors.background.peach,
    borderColor: Colors.orange.dark,
  },
  filterLabel: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    fontWeight: FontWeight.medium,
  },
  filterLabelActive: {
    color: Colors.orange.dark,
    fontWeight: FontWeight.semibold,
  },
  listContent: {
    padding: Spacing.base,
    paddingBottom: Spacing['4xl'],
    flexGrow: 1,
  },
});
