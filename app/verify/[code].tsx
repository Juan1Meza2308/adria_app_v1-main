/**
 * VerifyDocumentScreen — ruta pública (sin auth) para verificar un documento de transporte
 * a partir de un código QR. Equivalente a Adria Web `/verify/:code` (VerifyDocument.tsx).
 *
 * URL: /verify/ADRIA-DOC-12345
 *
 * Lee de Firestore via `verifyService.lookupByCode`. Las reglas permiten lectura pública
 * de `transportDocuments` filtrada por `qrCodeData`.
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ShieldCheck,
  ShieldAlert,
  MapPin,
  Package,
  Truck,
  User,
  Calendar,
  FileText,
  AlertCircle,
  CheckCircle2,
  Clock,
  Hash,
  ChevronLeft,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { verifyService } from '../../services/verifyService';
import { TransportDocument } from '../../types/document';

export default function VerifyDocumentScreen() {
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();
  const [loading, setLoading] = useState(true);
  const [document, setDocument] = useState<TransportDocument | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) {
      setError('Código no proporcionado');
      setLoading(false);
      return;
    }
    setLoading(true);
    verifyService
      .lookupByCode(code)
      .then((res) => {
        if (res.found && res.document) {
          setDocument(res.document);
          setError(null);
        } else {
          setError(res.error ?? 'Documento no encontrado');
        }
      })
      .catch((e) => setError(e?.message ?? 'Error de conexión'))
      .finally(() => setLoading(false));
  }, [code]);

  const isSigned = document?.status === 'signed' || document?.status === 'dispatched' || document?.status === 'completed';

  const fmtDate = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch {
      return iso;
    }
  };
  const fmtDateTime = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
    } catch {
      return iso;
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Verificación de documento</Text>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Colors.orange.dark} />
          <Text style={styles.loadingText}>Verificando documento...</Text>
        </View>
      ) : error || !document ? (
        <View style={styles.centerBox}>
          <ShieldAlert color={Colors.status.error} size={64} strokeWidth={1.5} />
          <Text style={styles.errorTitle}>No se pudo verificar</Text>
          <Text style={styles.errorSubtitle}>{error ?? 'Documento no encontrado'}</Text>
          <Text style={styles.codeHint}>Código: {code}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Banner de estado */}
          <View
            style={[
              styles.statusBanner,
              isSigned ? styles.statusBannerOk : styles.statusBannerPending,
            ]}
          >
            {isSigned ? (
              <ShieldCheck color="#fff" size={28} />
            ) : (
              <Clock color="#fff" size={28} />
            )}
            <View style={styles.statusBannerText}>
              <Text style={styles.statusBannerTitle}>
                {isSigned ? 'Documento verificado' : 'Pendiente de firma'}
              </Text>
              <Text style={styles.statusBannerSubtitle}>
                {isSigned
                  ? 'Este documento ADR ha sido firmado digitalmente'
                  : 'Este documento aún no ha sido firmado por el conductor'}
              </Text>
            </View>
          </View>

          {/* Info principal */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <FileText color={Colors.orange.dark} size={20} />
              <Text style={styles.cardTitle}>Información del documento</Text>
            </View>
            <InfoRow label="Número" value={document.documentNumber} bold />
            <InfoRow label="Estado" value={labelStatus(document.status)} />
            <InfoRow label="Fecha de transporte" value={fmtDate(document.transportDate)} />
            <InfoRow label="Modo de transporte" value={labelMode(document.transportMode)} />
          </View>

          {/* Expedidor */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Package color={Colors.orange.dark} size={20} />
              <Text style={styles.cardTitle}>Expedidor</Text>
            </View>
            <InfoRow label="Nombre" value={document.expeditor?.name ?? '—'} />
            <InfoRow label="Dirección" value={document.expeditor?.address ?? '—'} />
            {document.expeditor?.taxId && <InfoRow label="NIF/CIF" value={document.expeditor.taxId} />}
          </View>

          {/* Destinatario */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <MapPin color={Colors.orange.dark} size={20} />
              <Text style={styles.cardTitle}>Destinatario</Text>
            </View>
            <InfoRow label="Nombre" value={document.recipient?.name ?? '—'} />
            <InfoRow label="Dirección" value={document.recipient?.address ?? '—'} />
            {document.recipient?.taxId && <InfoRow label="NIF/CIF" value={document.recipient.taxId} />}
          </View>

          {/* Conductor y vehículo */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Truck color={Colors.orange.dark} size={20} />
              <Text style={styles.cardTitle}>Transporte</Text>
            </View>
            {document.driverName && <InfoRow label="Conductor" value={document.driverName} />}
            {document.vehiclePlate && <InfoRow label="Matrícula" value={document.vehiclePlate} />}
            {document.trailerPlate && <InfoRow label="Remolque" value={document.trailerPlate} />}
          </View>

          {/* Mercancías peligrosas */}
          {document.dangerousGoods && document.dangerousGoods.length > 0 && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <AlertCircle color={Colors.status.warning} size={20} />
                <Text style={styles.cardTitle}>Mercancías peligrosas</Text>
              </View>
              {document.dangerousGoods.map((g, i) => (
                <View key={i} style={styles.goodRow}>
                  <Text style={styles.goodUn}>UN {g.unNumber}</Text>
                  <Text style={styles.goodName} numberOfLines={2}>{g.name}</Text>
                  <Text style={styles.goodMeta}>
                    Clase {g.classDivision} · {g.quantity} {g.unit}
                  </Text>
                  {(g.isMarinePollutant || g.isLimitedQuantity) && (
                    <View style={styles.goodFlags}>
                      {g.isMarinePollutant && (
                        <View style={styles.mpBadge}>
                          <Text style={styles.mpText}>Contaminante del mar</Text>
                        </View>
                      )}
                      {g.isLimitedQuantity && (
                        <View style={styles.lqBadge}>
                          <Text style={styles.lqText}>Cantidad limitada (LQ)</Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}

          {/* Firma */}
          {isSigned && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <CheckCircle2 color={Colors.status.success} size={20} />
                <Text style={styles.cardTitle}>Firma digital</Text>
              </View>
              <InfoRow label="Firmado el" value={fmtDateTime(document.signedAt)} />
              {document.signatureHash && (
                <View style={styles.hashRow}>
                  <Hash color={Colors.text.tertiary} size={12} />
                  <Text style={styles.hashText} numberOfLines={2}>
                    {document.signatureHash}
                  </Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.securityBadge}>
            <ShieldCheck color={Colors.orange.dark} size={14} />
            <Text style={styles.securityText}>Verificación pública — Adria Platform</Text>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function InfoRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, bold && styles.infoValueBold]} numberOfLines={3}>{value}</Text>
    </View>
  );
}

function labelStatus(s?: string) {
  return (
    { draft: 'Borrador', pending: 'Pendiente', signed: 'Firmado', dispatched: 'En ruta', completed: 'Completado', cancelled: 'Cancelado' } as Record<string, string>
  )[s ?? ''] ?? s ?? '—';
}
function labelMode(m?: string) {
  return ({ road: 'Carretera', maritime: 'Marítimo', air: 'Aéreo' } as Record<string, string>)[m ?? ''] ?? m ?? '—';
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  backBtn: { padding: Spacing.xs, marginRight: Spacing.xs },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  loadingText: { fontSize: FontSize.base, color: Colors.text.secondary },
  errorTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary, marginTop: Spacing.md },
  errorSubtitle: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center' },
  codeHint: { fontSize: FontSize.sm, color: Colors.text.tertiary, marginTop: Spacing.sm },
  scrollContent: { padding: Spacing.base, paddingBottom: Spacing['4xl'] },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.xl,
    marginBottom: Spacing.md,
  },
  statusBannerOk: { backgroundColor: Colors.status.success },
  statusBannerPending: { backgroundColor: Colors.status.warning },
  statusBannerText: { flex: 1 },
  statusBannerTitle: { color: '#fff', fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  statusBannerSubtitle: { color: '#ffffffcc', fontSize: FontSize.sm, marginTop: 2 },
  card: {
    backgroundColor: '#fff',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.sm, paddingBottom: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.border.light },
  cardTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary },
  infoRow: { flexDirection: 'row', paddingVertical: Spacing.xs, gap: Spacing.md },
  infoLabel: { fontSize: FontSize.sm, color: Colors.text.tertiary, width: 120 },
  infoValue: { flex: 1, fontSize: FontSize.sm, color: Colors.text.primary },
  infoValueBold: { fontWeight: FontWeight.bold },
  goodRow: { paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.border.light },
  goodUn: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: Colors.orange.dark },
  goodName: { fontSize: FontSize.sm, color: Colors.text.primary, marginTop: 2 },
  goodMeta: { fontSize: FontSize.xs, color: Colors.text.tertiary, marginTop: 2 },
  goodFlags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginTop: Spacing.xs },
  mpBadge: {
    backgroundColor: Colors.status.infoBg,
    borderRadius: Radius.md,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.status.infoBorder,
  },
  mpText: { color: Colors.status.info, fontSize: FontSize.xs, fontWeight: FontWeight.semibold },
  lqBadge: {
    backgroundColor: Colors.status.neutralBg,
    borderRadius: Radius.md,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.status.neutralBorder,
  },
  lqText: { color: Colors.status.neutral, fontSize: FontSize.xs, fontWeight: FontWeight.semibold },
  hashRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.xs, marginTop: Spacing.xs, backgroundColor: Colors.background.beige, padding: Spacing.sm, borderRadius: Radius.sm },
  hashText: { flex: 1, fontSize: 10, color: Colors.text.tertiary, fontFamily: 'monospace' },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.md,
  },
  securityText: { fontSize: FontSize.xs, color: Colors.text.tertiary },
});
