import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  Modal,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, MapPin, Signature as FileSignature, Truck, TriangleAlert as AlertTriangle, Building2, Send, Paperclip, Sparkles } from 'lucide-react-native';
import { useDocumentStore } from '../../store/documentStore';
import { useRouteStore } from '../../store/routeStore';
import { useAuthStore } from '../../store/authStore';
import StatusBadge from '../../components/ui/StatusBadge';
import AppCard from '../../components/ui/AppCard';
import AppButton from '../../components/ui/AppButton';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';

const ADR_CLASS_LABELS: Record<string, string> = {
  '1': 'Clase 1 – Explosivos',
  '2': 'Clase 2 – Gases',
  '3': 'Clase 3 – Líquidos inflamables',
  '4.1': 'Clase 4.1 – Sólidos inflamables',
  '4.2': 'Clase 4.2 – Autocalentables',
  '4.3': 'Clase 4.3 – Reacción con agua',
  '5.1': 'Clase 5.1 – Comburentes',
  '5.2': 'Clase 5.2 – Peróxidos orgánicos',
  '6.1': 'Clase 6.1 – Tóxicos',
  '6.2': 'Clase 6.2 – Infecciosos',
  '7': 'Clase 7 – Radiactivos',
  '8': 'Clase 8 – Corrosivos',
  '9': 'Clase 9 – Varios',
};

function SectionHeader({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionIconBlock}>{icon}</View>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

export default function DocumentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { documents } = useDocumentStore();
  const { dispatchDocument } = useRouteStore();
  const [dispatching, setDispatching] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const navigatingRef = useRef(false);

  const doc = documents.find((d) => d.id === id);

  const handleDispatch = async () => {
    if (!doc) return;
    Alert.alert(
      'Despachar a ruta',
      '¿Crear una ruta planificada para este documento firmado? El documento cambiará a estado "En ruta".',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Despachar',
          onPress: async () => {
            setDispatching(true);
            try {
              const res = await dispatchDocument(doc.id, doc);
              Alert.alert(
                'Ruta creada',
                `Ruta ${res.routeNumber} generada. Ahora puedes iniciarla desde la pantalla de rutas.`,
                [
                  {
                    text: 'Ver ruta',
                    onPress: () => router.replace({ pathname: '/route/[id]', params: { id: res.routeId } } as any),
                  },
                ],
              );
            } catch (e: any) {
              Alert.alert('No se pudo despachar', e?.message ?? 'Error desconocido');
            } finally {
              setDispatching(false);
            }
          },
        },
      ],
    );
  };

  if (!doc) {
    return (
      <SafeAreaView style={styles.root} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color={Colors.text.primary} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Documento</Text>
        </View>
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>Documento no encontrado</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color={Colors.text.primary} size={24} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>{doc.documentNumber}</Text>
            <Text style={styles.headerDate}>
              {new Date(doc.transportDate).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
            </Text>
          </View>
          <StatusBadge status={doc.status} type="document" />
        </View>
      </SafeAreaView>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <AppCard>
          <SectionHeader
            icon={<Building2 color={Colors.orange.dark} size={16} />}
            title="Expedidor"
          />
          <InfoRow label="Empresa" value={doc.expeditor.name} />
          <InfoRow label="Dirección" value={`${doc.expeditor.address}, ${doc.expeditor.city}`} />
          <InfoRow label="País" value={doc.expeditor.country} />
          <InfoRow label="CIF/NIF" value={doc.expeditor.taxId} />
          <InfoRow label="Contacto" value={doc.expeditor.contactName} />
          <InfoRow label="Teléfono" value={doc.expeditor.contactPhone} />
        </AppCard>

        <AppCard>
          <SectionHeader
            icon={<MapPin color={Colors.status.info} size={16} />}
            title="Destinatario"
          />
          <InfoRow label="Empresa" value={doc.recipient.name} />
          <InfoRow label="Dirección" value={`${doc.recipient.address}, ${doc.recipient.city}`} />
          <InfoRow label="País" value={doc.recipient.country} />
          <InfoRow label="CIF/NIF" value={doc.recipient.taxId} />
          <InfoRow label="Contacto" value={doc.recipient.contactName} />
          <InfoRow label="Teléfono" value={doc.recipient.contactPhone} />
        </AppCard>

        <AppCard>
          <SectionHeader
            icon={<Truck color={Colors.text.secondary} size={16} />}
            title="Datos de transporte"
          />
          <InfoRow label="Conductor" value={doc.driverName} />
          <InfoRow label="Matrícula" value={doc.vehiclePlate} />
          <InfoRow label="Fecha" value={new Date(doc.transportDate).toLocaleDateString('es-ES')} />
          {doc.notes && <InfoRow label="Notas" value={doc.notes} />}
        </AppCard>

        {(() => {
          const photoUrls =
            doc.documentPhotoUrls && doc.documentPhotoUrls.length > 0
              ? doc.documentPhotoUrls
              : doc.documentPhotoUrl
                ? [doc.documentPhotoUrl]
                : [];
          if (photoUrls.length === 0) return null;
          return (
            <AppCard>
              <SectionHeader
                icon={<Paperclip color={Colors.status.info} size={16} />}
                title={
                  photoUrls.length > 1
                    ? `Documento digitalizado · ${photoUrls.length} páginas`
                    : 'Documento digitalizado'
                }
              />
              {photoUrls.length === 1 ? (
                <TouchableOpacity onPress={() => setLightboxUrl(photoUrls[0])} activeOpacity={0.9}>
                  <Image
                    source={{ uri: photoUrls[0] }}
                    style={styles.attachmentPhoto}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: Spacing.sm }}
                >
                  {photoUrls.map((url, i) => (
                    <TouchableOpacity key={i} onPress={() => setLightboxUrl(url)} activeOpacity={0.9}>
                      <View style={styles.galleryItem}>
                        <Image source={{ uri: url }} style={styles.galleryPhoto} resizeMode="cover" />
                        <View style={styles.galleryPageBadge}>
                          <Text style={styles.galleryPageText}>{i + 1}</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
              {typeof doc.aiExtractionConfidence === 'number' && doc.aiExtractionConfidence > 0 && (
                <View style={styles.aiBadge}>
                  <Sparkles color={Colors.orange.dark} size={12} />
                  <Text style={styles.aiBadgeText}>
                    Extraído con IA · {Math.round(doc.aiExtractionConfidence * 100)}% confianza
                  </Text>
                </View>
              )}
            </AppCard>
          );
        })()}

        <View style={styles.section}>
          <SectionHeader
            icon={<AlertTriangle color={Colors.orange.dark} size={16} />}
            title={`Mercancías peligrosas (${doc.dangerousGoods.length})`}
          />
          {doc.dangerousGoods.map((good) => (
            <AppCard key={good.id} style={styles.goodCard}>
              <View style={styles.goodHeader}>
                <View style={styles.unBadge}>
                  <Text style={styles.unText}>UN {good.unNumber}</Text>
                </View>
                <View style={styles.classBadge}>
                  <Text style={styles.classText}>Clase {good.classDivision}</Text>
                </View>
                {good.packingGroup && (
                  <View style={styles.pgBadge}>
                    <Text style={styles.pgText}>GE {good.packingGroup}</Text>
                  </View>
                )}
                {good.isMarinePollutant && (
                  <View style={styles.mpBadge}>
                    <Text style={styles.mpText}>Contaminante del mar</Text>
                  </View>
                )}
                {good.isLimitedQuantity && (
                  <View style={styles.lqBadge}>
                    <Text style={styles.lqText}>Cantidad limitada (LQ)</Text>
                  </View>
                )}
              </View>
              <Text style={styles.goodName}>{good.name}</Text>
              <Text style={styles.goodClassLabel}>{ADR_CLASS_LABELS[good.classDivision] ?? ''}</Text>
              <View style={styles.goodMeta}>
                <Text style={styles.goodMetaText}>
                  Cantidad: {good.quantity} {good.unit}
                  {good.weight ? ` · ${good.weight} kg` : ''}
                  {good.flashPoint != null ? ` · Punto inflamación: ${good.flashPoint}°C` : ''}
                </Text>
              </View>
            </AppCard>
          ))}
        </View>

        {doc.signatureHash && (
          <AppCard>
            <SectionHeader
              icon={<FileSignature color={Colors.status.success} size={16} />}
              title="Firma digital"
            />
            <InfoRow label="Hash SHA-256" value={doc.signatureHash} />
            <InfoRow label="Firmado el" value={doc.signedAt ? new Date(doc.signedAt).toLocaleString('es-ES') : undefined} />
            {doc.qrCodeData && <InfoRow label="QR Code" value="Generado" />}
          </AppCard>
        )}

        {doc.status === 'signed' && (
          <View style={styles.ctaBlock}>
            <AppButton
              label={dispatching ? 'Despachando...' : 'Despachar a ruta'}
              onPress={handleDispatch}
              fullWidth
              size="lg"
              disabled={dispatching}
              icon={dispatching ? <ActivityIndicator color="#fff" size="small" /> : <Send color="#fff" size={18} />}
            />
          </View>
        )}

        {doc.status === 'dispatched' && (
          <View style={styles.ctaBlock}>
            <AppButton
              label="Ver ruta asociada"
              onPress={() => {
                if (navigatingRef.current) return;
                navigatingRef.current = true;
                setTimeout(() => { navigatingRef.current = false; }, 800);
                if (doc.routeId) {
                  router.navigate(`/route/${doc.routeId}` as any);
                } else {
                  router.push('/(tabs)/routes' as any);
                }
              }}
              fullWidth
              size="lg"
              icon={<Truck color="#fff" size={18} />}
            />
          </View>
        )}

        {(doc.status === 'draft' || doc.status === 'pending') && (
          <View style={styles.ctaBlock}>
            <AppButton
              label="Firmar documento"
              onPress={() => router.push({ pathname: '/document/sign', params: { id: doc.id } } as any)}
              fullWidth
              size="lg"
              icon={<FileSignature color="#fff" size={18} />}
            />
            <AppButton
              label="Editar documento"
              onPress={() => router.push({ pathname: '/document/edit/[id]', params: { id: doc.id } } as any)}
              variant="outline"
              fullWidth
              size="lg"
            />
          </View>
        )}
      </ScrollView>

      <Modal visible={!!lightboxUrl} transparent animationType="fade" onRequestClose={() => setLightboxUrl(null)}>
        <StatusBar hidden />
        <View style={styles.lightboxOverlay}>
          <TouchableOpacity style={styles.lightboxClose} onPress={() => setLightboxUrl(null)}>
            <Text style={styles.lightboxCloseText}>✕</Text>
          </TouchableOpacity>
          {lightboxUrl && (
            <Image source={{ uri: lightboxUrl }} style={styles.lightboxImage} resizeMode="contain" />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background.cream,
  },
  safeHeader: {
    backgroundColor: Colors.background.cream,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
    ...Shadow.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  backBtn: {
    padding: Spacing.xs,
    marginRight: Spacing.xs,
  },
  headerCenter: {
    flex: 1,
  },
  headerTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  headerDate: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.base,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },
  sectionIconBlock: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.background.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: Spacing.md,
  },
  infoLabel: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    fontWeight: FontWeight.medium,
    flexShrink: 0,
  },
  infoValue: {
    fontSize: FontSize.sm,
    color: Colors.text.primary,
    fontWeight: FontWeight.medium,
    textAlign: 'right',
    flex: 1,
    flexWrap: 'wrap',
  },
  section: {
    gap: Spacing.sm,
  },
  goodCard: {
    gap: Spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: Colors.orange.dark,
  },
  goodHeader: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  unBadge: {
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.md,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  unText: {
    color: '#fff',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  classBadge: {
    backgroundColor: Colors.background.peach,
    borderRadius: Radius.md,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.orange.light,
  },
  classText: {
    color: Colors.orange.dark,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  pgBadge: {
    backgroundColor: Colors.status.neutralBg,
    borderRadius: Radius.md,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pgText: {
    color: Colors.text.secondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  mpBadge: {
    backgroundColor: Colors.status.infoBg,
    borderRadius: Radius.md,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.status.infoBorder,
  },
  mpText: {
    color: Colors.status.info,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  lqBadge: {
    backgroundColor: Colors.status.neutralBg,
    borderRadius: Radius.md,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.status.neutralBorder,
  },
  lqText: {
    color: Colors.status.neutral,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  goodName: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  goodClassLabel: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
  },
  goodMeta: {
    backgroundColor: Colors.background.cream,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  goodMetaText: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
  },
  ctaBlock: {
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundText: {
    color: Colors.text.secondary,
    fontSize: FontSize.base,
  },
  attachmentPhoto: {
    width: '100%',
    height: 220,
    borderRadius: Radius.lg,
    backgroundColor: Colors.background.cream,
  },
  galleryItem: {
    width: 160,
    height: 220,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: Colors.background.cream,
  },
  galleryPhoto: { width: '100%', height: '100%' },
  galleryPageBadge: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  galleryPageText: {
    color: '#fff',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
    backgroundColor: Colors.background.peach,
  },
  aiBadgeText: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: Colors.orange.dark,
  },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImage: {
    width: '100%',
    height: '100%',
  },
  lightboxClose: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxCloseText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: FontWeight.bold,
  },
});
