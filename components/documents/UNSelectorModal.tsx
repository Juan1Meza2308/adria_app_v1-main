import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Package, Search, X, Zap } from 'lucide-react-native';
import { unMaterialsService, UNMaterial } from '../../services/unMaterialsService';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

const CLASS_COLORS: Record<string, { bg: string; text: string }> = {
  '1':   { bg: '#FEF3C7', text: '#92400E' },
  '2':   { bg: '#DBEAFE', text: '#1E40AF' },
  '2.1': { bg: '#FEE2E2', text: '#991B1B' },
  '2.2': { bg: '#DBEAFE', text: '#1E40AF' },
  '2.3': { bg: '#F3F4F6', text: '#374151' },
  '3':   { bg: '#FEE2E2', text: '#991B1B' },
  '4.1': { bg: '#FEF3C7', text: '#92400E' },
  '4.2': { bg: '#FEF3C7', text: '#92400E' },
  '4.3': { bg: '#DBEAFE', text: '#1E40AF' },
  '5.1': { bg: '#FCE7F3', text: '#9D174D' },
  '5.2': { bg: '#FCE7F3', text: '#9D174D' },
  '6.1': { bg: '#D1FAE5', text: '#065F46' },
  '6.2': { bg: '#D1FAE5', text: '#065F46' },
  '7':   { bg: '#DBEAFE', text: '#1E40AF' },
  '8':   { bg: '#EDE9FE', text: '#5B21B6' },
  '9':   { bg: '#F3F4F6', text: '#374151' },
};

export function getClassColor(cls: string) {
  return CLASS_COLORS[cls] ?? { bg: '#F3F4F6', text: '#374151' };
}

interface UNSelectorModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (material: UNMaterial) => void;
}

export default function UNSelectorModal({ visible, onClose, onSelect }: UNSelectorModalProps) {
  const [search, setSearch] = useState('');
  const totalCount = useMemo(() => unMaterialsService.getTotalCount(), []);

  const results = useMemo(() => {
    if (search.trim().length < 1) return [];
    return unMaterialsService.search(search.trim(), 15);
  }, [search]);

  const handleClose = () => {
    setSearch('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <SafeAreaView style={styles.modalRoot} edges={['top']}>
        <View style={styles.modalHeader}>
          <View>
            <Text style={styles.modalTitle}>Buscar materia UN</Text>
            <Text style={styles.modalSubtitle}>{totalCount} materiales ADR</Text>
          </View>
          <TouchableOpacity onPress={handleClose} style={styles.modalClose}>
            <X color={Colors.text.primary} size={22} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchBox}>
          <Search color={Colors.text.tertiary} size={18} />
          <TextInput
            style={styles.searchInput}
            placeholder="Número UN o nombre (ej: 1203, gasolina)"
            placeholderTextColor={Colors.text.tertiary}
            value={search}
            onChangeText={setSearch}
            autoFocus
            autoCapitalize="characters"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X color={Colors.text.tertiary} size={16} />
            </TouchableOpacity>
          )}
        </View>

        {results.length > 0 && (
          <View style={styles.resultsHeader}>
            <Text style={styles.resultsCount}>{results.length} resultado{results.length !== 1 ? 's' : ''}</Text>
            <View style={styles.instantBadge}>
              <Zap color={Colors.status.info} size={11} />
              <Text style={styles.instantText}>Búsqueda instantánea</Text>
            </View>
          </View>
        )}

        <FlatList
          data={results}
          keyExtractor={(item) => item.unNumber}
          contentContainerStyle={styles.resultsList}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Package color={Colors.text.tertiary} size={36} strokeWidth={1.5} />
              {search.length === 0 ? (
                <>
                  <Text style={styles.emptyTitle}>Busca una materia peligrosa</Text>
                  <Text style={styles.emptyHint}>Por número UN (1203), nombre (gasolina) o clase (3)</Text>
                </>
              ) : (
                <>
                  <Text style={styles.emptyTitle}>Sin resultados para "{search}"</Text>
                  <Text style={styles.emptyHint}>Prueba con otro término o el número UN de 4 dígitos</Text>
                </>
              )}
            </View>
          }
          renderItem={({ item }) => {
            const clr = getClassColor(item.class);
            return (
              <TouchableOpacity
                style={styles.resultItem}
                onPress={() => { onSelect(item); handleClose(); }}
                activeOpacity={0.7}
              >
                <View style={styles.unBadgeSmall}>
                  <Text style={styles.unTextSmall}>UN</Text>
                  <Text style={styles.unNumberSmall}>{item.unNumber}</Text>
                </View>
                <View style={styles.resultInfo}>
                  <Text style={styles.resultName} numberOfLines={2}>{item.name || '—'}</Text>
                  <View style={styles.resultMetas}>
                    <View style={[styles.classPill, { backgroundColor: clr.bg }]}>
                      <Text style={[styles.classPillText, { color: clr.text }]}>Clase {item.class}</Text>
                    </View>
                    {item.packingGroup && (
                      <View style={styles.gePill}>
                        <Text style={styles.gePillText}>GE {item.packingGroup}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1, backgroundColor: Colors.background.cream },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border.light,
  },
  modalTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  modalSubtitle: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2 },
  modalClose: { padding: Spacing.xs },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    margin: Spacing.base, backgroundColor: '#fff',
    borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border.default,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
  },
  searchInput: { flex: 1, fontSize: FontSize.base, color: Colors.text.primary, paddingVertical: 4 },
  resultsHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.base, paddingBottom: Spacing.sm,
  },
  resultsCount: { fontSize: FontSize.xs, color: Colors.text.secondary, fontWeight: FontWeight.medium },
  instantBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.status.infoBg, paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: Radius.full,
  },
  instantText: { fontSize: 10, color: Colors.status.info, fontWeight: FontWeight.semibold },
  resultsList: { paddingHorizontal: Spacing.base, paddingBottom: Spacing['4xl'], gap: Spacing.sm },
  emptyState: {
    alignItems: 'center', justifyContent: 'center',
    paddingVertical: Spacing['3xl'], paddingHorizontal: Spacing.xl, gap: Spacing.sm,
  },
  emptyTitle: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.text.primary, textAlign: 'center', marginTop: Spacing.sm },
  emptyHint: { fontSize: FontSize.sm, color: Colors.text.secondary, textAlign: 'center' },
  resultItem: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: '#fff', borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border.light,
  },
  unBadgeSmall: { backgroundColor: Colors.orange.dark, paddingHorizontal: 8, paddingVertical: 4, borderRadius: Radius.md, minWidth: 60, alignItems: 'center' },
  unTextSmall: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  unNumberSmall: { color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.bold, marginTop: 1 },
  resultInfo: { flex: 1 },
  resultName: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text.primary },
  resultMetas: { flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  classPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.sm },
  classPillText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  gePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.sm, backgroundColor: Colors.background.beige },
  gePillText: { fontSize: FontSize.xs, fontWeight: FontWeight.medium, color: Colors.text.secondary },
});
