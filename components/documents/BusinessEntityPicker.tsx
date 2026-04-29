import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Users, Search, X, Building2, MapPin } from 'lucide-react-native';
import {
  businessEntityService,
  BusinessEntityRecord,
  BusinessEntityType,
} from '../../services/businessEntityService';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

interface Props {
  userId: string;
  role: 'shipper' | 'consignee';
  onSelect: (entity: BusinessEntityRecord) => void;
  buttonLabel?: string;
}

/**
 * Botón + modal que muestra los expedidores/destinatarios frecuentes del conductor.
 * Al seleccionar, el padre recibe la entity completa para rellenar los campos del form.
 */
export default function BusinessEntityPicker({
  userId,
  role,
  onSelect,
  buttonLabel,
}: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [entities, setEntities] = useState<BusinessEntityRecord[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const typeFilter: BusinessEntityType = role;
    businessEntityService
      .listRecent(userId, typeFilter, 30)
      .then((rows) => setEntities(rows))
      .finally(() => setLoading(false));
  }, [open, role, userId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entities;
    return entities.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.address.toLowerCase().includes(q) ||
        (e.taxId ?? '').toLowerCase().includes(q),
    );
  }, [search, entities]);

  const handleSelect = (e: BusinessEntityRecord) => {
    onSelect(e);
    setOpen(false);
    setSearch('');
  };

  return (
    <>
      <TouchableOpacity
        style={styles.triggerBtn}
        onPress={() => setOpen(true)}
        activeOpacity={0.7}
      >
        <Users color={Colors.orange.dark} size={16} />
        <Text style={styles.triggerText}>
          {buttonLabel ?? (role === 'shipper' ? 'Usar expedidor frecuente' : 'Usar destinatario frecuente')}
        </Text>
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.modalRoot} edges={['top']}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>
                {role === 'shipper' ? 'Expedidores frecuentes' : 'Destinatarios frecuentes'}
              </Text>
              <Text style={styles.modalSubtitle}>{entities.length} contactos guardados</Text>
            </View>
            <TouchableOpacity onPress={() => setOpen(false)} style={styles.modalClose} hitSlop={10}>
              <X color={Colors.text.primary} size={22} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchBox}>
            <Search color={Colors.text.tertiary} size={18} />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar por nombre, dirección o CIF"
              placeholderTextColor={Colors.text.tertiary}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
                <X color={Colors.text.tertiary} size={16} />
              </TouchableOpacity>
            )}
          </View>

          {loading ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={Colors.orange.dark} />
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.resultsList}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Building2 color={Colors.text.tertiary} size={36} strokeWidth={1.5} />
                  <Text style={styles.emptyTitle}>
                    {entities.length === 0 ? 'Sin contactos guardados' : 'Sin resultados'}
                  </Text>
                  <Text style={styles.emptyHint}>
                    {entities.length === 0
                      ? 'Los expedidores y destinatarios se guardan automáticamente al crear un documento.'
                      : 'Prueba con otra búsqueda'}
                  </Text>
                </View>
              }
              renderItem={({ item }) => {
                const count = role === 'shipper'
                  ? item.totalShipmentsAsShipper
                  : item.totalShipmentsAsConsignee;
                return (
                  <TouchableOpacity
                    style={styles.resultItem}
                    onPress={() => handleSelect(item)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.resultIcon}>
                      <Building2 color={Colors.orange.dark} size={16} />
                    </View>
                    <View style={styles.resultInfo}>
                      <View style={styles.nameRow}>
                        <Text style={styles.resultName} numberOfLines={1}>{item.name}</Text>
                        {count > 0 && (
                          <View style={styles.countBadge}>
                            <Text style={styles.countText}>×{count}</Text>
                          </View>
                        )}
                      </View>
                      {item.taxId ? (
                        <Text style={styles.resultMeta} numberOfLines={1}>{item.taxId}</Text>
                      ) : null}
                      <View style={styles.locationRow}>
                        <MapPin color={Colors.text.tertiary} size={11} />
                        <Text style={styles.resultAddress} numberOfLines={1}>
                          {item.address}{item.city ? `, ${item.city}` : ''}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  triggerBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md,
    borderRadius: Radius.full, borderWidth: 1, borderColor: Colors.orange.light,
    backgroundColor: Colors.background.peach,
    alignSelf: 'flex-start',
    marginBottom: Spacing.md,
  },
  triggerText: { fontSize: FontSize.xs, fontWeight: FontWeight.semibold, color: Colors.orange.dark },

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
  resultsList: { paddingHorizontal: Spacing.base, paddingBottom: Spacing['4xl'], gap: Spacing.sm },
  emptyState: {
    alignItems: 'center', justifyContent: 'center',
    paddingVertical: Spacing['3xl'], paddingHorizontal: Spacing.xl, gap: Spacing.sm,
  },
  emptyTitle: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.text.primary, textAlign: 'center', marginTop: Spacing.sm },
  emptyHint: { fontSize: FontSize.sm, color: Colors.text.secondary, textAlign: 'center' },
  resultItem: {
    flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md,
    backgroundColor: '#fff', borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border.light,
  },
  resultIcon: { backgroundColor: Colors.background.peach, padding: Spacing.sm, borderRadius: Radius.md },
  resultInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  resultName: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text.primary, flex: 1 },
  countBadge: { backgroundColor: Colors.orange.dark, paddingHorizontal: 6, paddingVertical: 1, borderRadius: Radius.sm },
  countText: { color: '#fff', fontSize: 10, fontWeight: FontWeight.bold },
  resultMeta: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  resultAddress: { fontSize: FontSize.xs, color: Colors.text.tertiary, flex: 1 },
});
