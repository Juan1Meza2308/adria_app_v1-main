import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Platform, Alert, ActivityIndicator, Modal, TextInput, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, FileText, CheckCircle2, AlertTriangle, Clock, UploadCloud, Plus, Trash2, ExternalLink, X } from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as Linking from 'expo-linking';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import {
  listDriverDocuments,
  uploadDriverDocument,
  deleteDriverDocument,
  computeExpiryState,
  DOCUMENT_TYPE_LABELS,
  DriverDocument,
  DriverDocumentType,
} from '../../services/driverDocumentsService';

function isExpired(dateStr?: string): boolean {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date();
}

function isExpiringSoon(dateStr?: string): boolean {
  if (!dateStr) return false;
  const expiry = new Date(dateStr);
  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  return expiry >= now && expiry <= thirtyDays;
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return 'Sin fecha';
  return new Date(dateStr).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
}

interface DocItem {
  id: string;
  name: string;
  number?: string;
  expiry?: string;
  status: 'valid' | 'expiring' | 'expired' | 'missing';
}

export default function ProfileDocumentsScreen() {
  const router = useRouter();
  const { driver, user } = useAuthStore();
  const [uploaded, setUploaded] = useState<DriverDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const reload = async () => {
    if (!driver?.id) return;
    setLoading(true);
    try {
      const docs = await listDriverDocuments(driver.id);
      setUploaded(docs);
    } catch (e) {
      console.error('[documents] listDriverDocuments:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, [driver?.id]);

  const handleUpload = async (type: DriverDocumentType) => {
    setPickerOpen(false);
    if (!driver?.id || !user?.id) {
      Alert.alert('Error', 'Tu perfil de conductor no está disponible.');
      return;
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const file = result.assets[0];
      setUploading(true);
      await uploadDriverDocument({
        driverId: driver.id,
        authUid: user.id,
        type,
        name: DOCUMENT_TYPE_LABELS[type],
        localUri: file.uri,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.mimeType,
      });
      await reload();
      Alert.alert('Subido', 'Documento subido correctamente. Quedará pendiente de verificación.');
    } catch (e: any) {
      Alert.alert('Error al subir', e?.message ?? 'No se pudo subir el documento');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = (d: DriverDocument) => {
    Alert.alert('Eliminar documento', `¿Eliminar "${d.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDriverDocument(d);
            await reload();
          } catch (e: any) {
            Alert.alert('Error', e?.message ?? 'No se pudo eliminar');
          }
        },
      },
    ]);
  };

  const buildStatus = (expiry?: string, number?: string): DocItem['status'] => {
    if (!number && !expiry) return 'missing';
    if (isExpired(expiry)) return 'expired';
    if (isExpiringSoon(expiry)) return 'expiring';
    return 'valid';
  };

  const docs: DocItem[] = [
    {
      id: 'license',
      name: 'Permiso de Conducir',
      number: driver?.licenseNumber,
      expiry: driver?.licenseExpiry,
      status: buildStatus(driver?.licenseExpiry, driver?.licenseNumber),
    },
    {
      id: 'adr',
      name: 'Certificado ADR',
      number: driver?.adrCertNumber,
      expiry: driver?.adrCertExpiry,
      status: buildStatus(driver?.adrCertExpiry, driver?.adrCertNumber),
    },
    {
      id: 'cap',
      name: 'Certificado CAP',
      number: driver?.capCertNumber,
      expiry: driver?.capCertExpiry,
      status: buildStatus(driver?.capCertExpiry, driver?.capCertNumber),
    },
  ];

  const statusConfig: Record<DocItem['status'], { icon: React.ReactNode; label: string; labelColor: string; cardBg?: string; cardBorder?: string; borderStyle?: 'solid' | 'dashed' }> = {
    valid: {
      icon: <CheckCircle2 color={Colors.status.success} size={22} />,
      label: 'Al día',
      labelColor: Colors.status.success,
    },
    expiring: {
      icon: <Clock color={Colors.status.warning} size={22} />,
      label: 'Próximo a vencer',
      labelColor: Colors.status.warning,
      cardBg: Colors.status.warningBg,
      cardBorder: Colors.status.warningBorder,
    },
    expired: {
      icon: <AlertTriangle color={Colors.status.error} size={22} />,
      label: 'Vencido',
      labelColor: Colors.status.error,
      cardBg: Colors.status.errorBg,
      cardBorder: Colors.status.errorBorder,
    },
    missing: {
      icon: <FileText color={Colors.text.tertiary} size={22} />,
      label: 'Sin datos',
      labelColor: Colors.text.tertiary,
      borderStyle: 'dashed',
    },
  };

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Habilitaciones y Títulos</Text>
      </SafeAreaView>

      <FlatList
        data={docs}
        contentContainerStyle={styles.scrollContent}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const cfg = statusConfig[item.status];
          return (
            <View style={[
              styles.docCard,
              cfg.cardBg ? { backgroundColor: cfg.cardBg } : {},
              cfg.cardBorder ? { borderColor: cfg.cardBorder } : {},
              cfg.borderStyle === 'dashed' ? { borderStyle: 'dashed' } : {},
            ]}>
              <View style={styles.docLeft}>
                <View style={styles.docIconBox}>{cfg.icon}</View>
                <View style={styles.docInfo}>
                  <Text style={styles.docName}>{item.name}</Text>
                  {item.number ? (
                    <Text style={styles.docNumber}>Nº: {item.number}</Text>
                  ) : null}
                  <Text style={styles.docSub}>
                    {item.expiry ? `Vence: ${formatDate(item.expiry)}` : 'Sin fecha de vencimiento'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.statusLabel, { color: cfg.labelColor }]}>{cfg.label}</Text>
            </View>
          );
        }}
        ListFooterComponent={
          <View>
            <Text style={styles.sectionHeading}>Documentos subidos</Text>
            {loading ? (
              <ActivityIndicator color={Colors.orange.dark} style={{ marginTop: Spacing.md }} />
            ) : uploaded.length === 0 ? (
              <Text style={styles.emptyText}>Aún no has subido documentos.</Text>
            ) : (
              uploaded.map((d) => {
                const exp = computeExpiryState(d.expiryDate);
                const statusColor =
                  d.status === 'verified'
                    ? Colors.status.success
                    : d.status === 'rejected'
                      ? Colors.status.error
                      : Colors.status.warning;
                const statusLabel =
                  d.status === 'verified'
                    ? 'Verificado'
                    : d.status === 'rejected'
                      ? 'Rechazado'
                      : d.status === 'expired'
                        ? 'Expirado'
                        : 'Pendiente';
                return (
                  <View key={d.id} style={styles.uploadedCard}>
                    <View style={styles.uploadedLeft}>
                      <FileText color={Colors.orange.dark} size={20} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.uploadedName} numberOfLines={1}>{d.name}</Text>
                        <Text style={styles.uploadedMeta}>
                          {DOCUMENT_TYPE_LABELS[d.type]}
                          {d.expiryDate
                            ? ` · Vence ${formatDate(d.expiryDate)}${exp.isExpired ? ' (EXPIRADO)' : exp.isExpiringSoon ? ` (en ${exp.daysUntilExpiry}d)` : ''}`
                            : ''}
                        </Text>
                        <Text style={[styles.uploadedStatus, { color: statusColor }]}>{statusLabel}</Text>
                      </View>
                    </View>
                    <View style={styles.uploadedActions}>
                      <TouchableOpacity onPress={() => Linking.openURL(d.fileUrl)} style={styles.iconBtn}>
                        <ExternalLink color={Colors.text.secondary} size={18} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDelete(d)} style={styles.iconBtn}>
                        <Trash2 color={Colors.status.error} size={18} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}

            <TouchableOpacity
              style={styles.uploadCta}
              onPress={() => setPickerOpen(true)}
              disabled={uploading}
              activeOpacity={0.85}
            >
              {uploading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Plus color="#fff" size={20} />
                  <Text style={styles.uploadCtaText}>Subir documento</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        }
      />

      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setPickerOpen(false)}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Tipo de documento</Text>
              <TouchableOpacity onPress={() => setPickerOpen(false)} hitSlop={10}>
                <X color={Colors.text.primary} size={22} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {(Object.keys(DOCUMENT_TYPE_LABELS) as DriverDocumentType[]).map((t) => (
                <TouchableOpacity key={t} style={styles.typeRow} onPress={() => handleUpload(t)}>
                  <FileText color={Colors.orange.dark} size={20} />
                  <Text style={styles.typeLabel}>{DOCUMENT_TYPE_LABELS[t]}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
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
  scrollContent: { padding: Spacing.lg, paddingBottom: Spacing['4xl'], gap: Spacing.md },
  docCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border.light,
    gap: Spacing.md,
  },
  docLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  docIconBox: {
    width: 40, height: 40, borderRadius: Radius.md,
    backgroundColor: Colors.background.beige,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  docInfo: { flex: 1 },
  docName: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary },
  docNumber: {
    fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
  },
  docSub: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2 },
  statusLabel: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, flexShrink: 0, textAlign: 'right', maxWidth: 80 },
  uploadBox: {
    alignItems: 'center', backgroundColor: Colors.background.peach,
    padding: Spacing.xl, borderRadius: Radius.xl,
    borderWidth: 1, borderColor: Colors.orange.light, borderStyle: 'dashed',
    marginTop: Spacing.xl,
  },
  uploadTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary, marginTop: Spacing.sm },
  uploadSub: { fontSize: FontSize.sm, color: Colors.text.secondary, textAlign: 'center', marginTop: 4, lineHeight: 20 },
  sectionHeading: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.text.tertiary, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: Spacing.xl, marginBottom: Spacing.sm },
  emptyText: { fontSize: FontSize.sm, color: Colors.text.tertiary, fontStyle: 'italic', textAlign: 'center', paddingVertical: Spacing.md },
  uploadedCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: '#fff', borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border.light,
    marginBottom: Spacing.sm,
  },
  uploadedLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  uploadedName: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text.primary },
  uploadedMeta: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2 },
  uploadedStatus: { fontSize: FontSize.xs, fontWeight: FontWeight.semibold, marginTop: 2 },
  uploadedActions: { flexDirection: 'row', gap: Spacing.xs },
  iconBtn: { padding: Spacing.sm },
  uploadCta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    backgroundColor: Colors.orange.dark, borderRadius: Radius.xl,
    paddingVertical: Spacing.md, marginTop: Spacing.lg,
  },
  uploadCtaText: { color: '#fff', fontSize: FontSize.base, fontWeight: FontWeight.bold },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, padding: Spacing.base, maxHeight: '70%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md, paddingBottom: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.border.light },
  modalTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border.light },
  typeLabel: { fontSize: FontSize.base, color: Colors.text.primary },
});
