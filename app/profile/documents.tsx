import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, FileText, CheckCircle2, AlertTriangle, Clock, UploadCloud } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';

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
  const { driver } = useAuthStore();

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
          <View style={styles.uploadBox}>
            <UploadCloud color={Colors.orange.dark} size={32} />
            <Text style={styles.uploadTitle}>Actualizar documentos</Text>
            <Text style={styles.uploadSub}>
              Para actualizar tus habilitaciones, contacta con tu empresa o el administrador de la plataforma.
            </Text>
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
});
