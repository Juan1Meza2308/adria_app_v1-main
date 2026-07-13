import React, { useCallback, useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Share,
  ActivityIndicator,
  InteractionManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { ChevronLeft, Navigation, Clock, Ruler, Shield, Share2, Camera, Play, CircleCheck as CheckCircle, FileText, MapPin, Radio, CircleStop as StopCircle, LocateFixed, Route as RouteIcon, ChevronDown, ChevronUp, TriangleAlert } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouteStore } from '../../store/routeStore';
import { useAuthStore } from '../../store/authStore';
import { useLocationStore } from '../../store/locationStore';
import { useNotificationStore } from '../../store/notificationStore';
import { formatDistanceKm, formatDurationMin } from '../../utils/format';
import StatusBadge from '../../components/ui/StatusBadge';
import AppCard from '../../components/ui/AppCard';
import AppButton from '../../components/ui/AppButton';
import RouteMapView from '../../components/routes/CercaliaWebMap';
import ShareRouteModal from '../../components/routes/ShareRouteModal';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';

function SignageScoreBlock({ status, score }: { status: string; score?: number }) {
  const config: Record<string, { label: string; color: string; bg: string; desc: string }> = {
    not_validated: { label: 'Sin validar', color: Colors.status.neutral, bg: Colors.status.neutralBg, desc: 'Realiza la validación antes de salir' },
    pending: { label: 'Pendiente', color: Colors.status.warning, bg: Colors.status.warningBg, desc: 'Validación en proceso' },
    compliant: { label: 'Conforme', color: Colors.status.success, bg: Colors.status.successBg, desc: 'Señalización ADR 5.3 correcta' },
    warning: { label: 'Advertencia', color: Colors.status.warning, bg: Colors.status.warningBg, desc: 'Revisar elementos señalados' },
    non_compliant: { label: 'No conforme', color: Colors.status.error, bg: Colors.status.errorBg, desc: 'Corrección obligatoria antes de circular' },
  };
  const c = config[status] ?? config.not_validated;

  return (
    <View style={[styles.signageBlock, { backgroundColor: c.bg, borderColor: `${c.color}33` }]}>
      <View style={styles.signageLeft}>
        <Shield color={c.color} size={22} strokeWidth={2} />
        <View>
          <Text style={[styles.signageLabel, { color: c.color }]}>{c.label}</Text>
          <Text style={styles.signageDesc}>{c.desc}</Text>
        </View>
      </View>
      {score !== undefined && (
        <Text style={[styles.signageScore, { color: c.color }]}>{score}%</Text>
      )}
    </View>
  );
}

function GpsTrackingPanel({ routeId }: { routeId: string }) {
  const { user } = useAuthStore();
  const { sendAlert } = useNotificationStore();
  const {
    isTracking,
    trackingRouteId,
    currentLat,
    currentLng,
    permissionDenied,
    error,
    startTracking,
    stopTracking,
    fetchCurrentPosition,
  } = useLocationStore();

  const isThisRoute = isTracking && trackingRouteId === routeId;

  const handleStartTracking = async () => {
    if (!user?.id) return;
    const ok = await startTracking(routeId, user.id);
    if (ok) {
      await sendAlert('Rastreo GPS activo', 'Tu ubicación se está registrando en tiempo real.');
    }
  };

  const handleStopTracking = async () => {
    await stopTracking();
    await sendAlert('Rastreo GPS detenido', 'El seguimiento de ubicación ha finalizado.');
  };

  if (Platform.OS === 'web') {
    return (
      <AppCard>
        <View style={styles.gpsRow}>
          <MapPin color={Colors.text.tertiary} size={18} />
          <Text style={styles.gpsUnavailable}>GPS no disponible en web</Text>
        </View>
      </AppCard>
    );
  }

  return (
    <AppCard>
      <View style={styles.gpsTitleRow}>
        <View style={[styles.gpsDot, { backgroundColor: isThisRoute ? Colors.status.success : Colors.border.default }]} />
        <Text style={styles.gpsTitle}>Rastreo GPS</Text>
        {isThisRoute && (
          <View style={styles.liveChip}>
            <Radio color={Colors.status.success} size={11} strokeWidth={2.5} />
            <Text style={styles.liveText}>EN VIVO</Text>
          </View>
        )}
      </View>

      {(currentLat !== null && currentLng !== null) && (
        <View style={styles.coordsRow}>
          <LocateFixed color={Colors.orange.dark} size={14} />
          <Text style={styles.coordsText}>
            {currentLat.toFixed(5)}, {currentLng.toFixed(5)}
          </Text>
        </View>
      )}

      {permissionDenied && (
        <View style={styles.permissionWarning}>
          <Text style={styles.permissionWarningText}>
            Permiso de ubicación denegado. Actívalo en Ajustes del dispositivo.
          </Text>
        </View>
      )}

      {error && !permissionDenied && (
        <Text style={styles.gpsError}>{error}</Text>
      )}

      <View style={styles.gpsActions}>
        {!isThisRoute ? (
          <>
            <TouchableOpacity style={styles.gpsBtnPrimary} onPress={handleStartTracking} activeOpacity={0.85}>
              <Play color="#fff" size={14} strokeWidth={2.5} />
              <Text style={styles.gpsBtnPrimaryText}>Iniciar rastreo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.gpsBtnSecondary} onPress={fetchCurrentPosition} activeOpacity={0.85}>
              <LocateFixed color={Colors.orange.dark} size={14} />
              <Text style={styles.gpsBtnSecondaryText}>Mi posición</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity style={styles.gpsBtnStop} onPress={handleStopTracking} activeOpacity={0.85}>
            <StopCircle color="#fff" size={14} strokeWidth={2.5} />
            <Text style={styles.gpsBtnPrimaryText}>Detener rastreo</Text>
          </TouchableOpacity>
        )}
      </View>
    </AppCard>
  );
}

function InstructionsPanel({ instructions }: { instructions: { text: string; distanceM: number; durationS: number }[] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? instructions : instructions.slice(0, 4);
  const formatDist = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`;

  return (
    <AppCard>
      <TouchableOpacity style={styles.instructionsHeader} onPress={() => setExpanded(!expanded)} activeOpacity={0.8}>
        <Navigation color={Colors.orange.dark} size={18} />
        <Text style={styles.instructionsTitle}>Instrucciones de navegación</Text>
        <Text style={styles.instructionsCount}>{instructions.length}</Text>
        {expanded ? <ChevronUp color={Colors.text.tertiary} size={18} /> : <ChevronDown color={Colors.text.tertiary} size={18} />}
      </TouchableOpacity>
      <View style={styles.instructionsList}>
        {visible.map((step, i) => (
          <View key={i} style={styles.instructionRow}>
            <View style={styles.instructionIndex}>
              <Text style={styles.instructionIndexText}>{i + 1}</Text>
            </View>
            <View style={styles.instructionContent}>
              <Text style={styles.instructionText}>{step.text}</Text>
              {step.distanceM > 0 && (
                <Text style={styles.instructionMeta}>{formatDist(step.distanceM)}</Text>
              )}
            </View>
          </View>
        ))}
        {!expanded && instructions.length > 4 && (
          <TouchableOpacity onPress={() => setExpanded(true)} style={styles.showMoreBtn}>
            <Text style={styles.showMoreText}>Ver {instructions.length - 4} pasos más</Text>
            <ChevronDown color={Colors.orange.dark} size={14} />
          </TouchableOpacity>
        )}
      </View>
    </AppCard>
  );
}

export default function RouteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { routes, calculateCercaliaRoute, calculatingRouteId, shareRoute, getRouteById, fetchRoutes } = useRouteStore();
  const { currentLat, currentLng } = useLocationStore();
  const [routeError, setRouteError] = useState<string | null>(null);
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [showMap, setShowMap] = useState(false);
  // Id de la última ruta cuyo auto-cálculo de Cercalia falló. Evita que el
  // efecto de auto-cálculo reintente en bucle: calculateCercaliaRoute limpia
  // calculatingRouteId también cuando falla, y ese campo es dependencia del
  // efecto, así que sin este freno cada fallo se re-disparaba a sí mismo sin
  // pausa (congelaba la app entera cuando el error era síncrono, ej. "ruta
  // fuera de cobertura"). El botón "Calcular ruta ADR con Cercalia" sigue
  // permitiendo reintentar manualmente sin esta restricción.
  const autoCalcFailedRouteIdRef = useRef<string | null>(null);

  // Mount the WebView only after the entry animation completes; destroy it as
  // soon as focus is lost so it doesn't compete with the back animation.
  useFocusEffect(
    useCallback(() => {
      const task = InteractionManager.runAfterInteractions(() => setShowMap(true));
      return () => {
        task.cancel();
        setShowMap(false);
      };
    }, []),
  );

  const handleGenerateLink = useCallback(async () => {
    if (!id) throw new Error('Ruta no disponible');
    return shareRoute(id);
  }, [id, shareRoute]);

  const route = routes.find((r) => r.id === id);

  // Si la ruta no está en memoria (recién creada por dispatch, o deep-link), cárgala por ID.
  useEffect(() => {
    if (!id || route) return;
    setLoadingRoute(true);
    getRouteById(id)
      .then((found) => { if (!found) return fetchRoutes(); })
      .finally(() => setLoadingRoute(false));
  }, [id, route]);

  // Auto-calcular trazado Cercalia al entrar si todavía no existe (como la web).
  useEffect(() => {
    if (!route) return;
    if (route.cercaliaData) return;
    if (calculatingRouteId === route.id) return;
    if (autoCalcFailedRouteIdRef.current === route.id) return;

    const oLat = route.origin?.coordinates?.lat;
    const oLng = route.origin?.coordinates?.lng;
    const dLat = route.destination?.coordinates?.lat;
    const dLng = route.destination?.coordinates?.lng;

    // Rechaza: null, undefined, NaN, Infinity, o exactamente cero (sin dato en Firestore)
    if (
      !Number.isFinite(oLat) || !Number.isFinite(oLng) ||
      !Number.isFinite(dLat) || !Number.isFinite(dLng) ||
      oLat === 0 || oLng === 0 || dLat === 0 || dLng === 0
    ) return;

    // Se marca ANTES de llamar (no solo en el catch) para no dejar ventana de
    // carrera: calculatingRouteId cambia de forma síncrona dentro del store y
    // podría volver a disparar este efecto antes de que el .catch de abajo
    // llegue a ejecutarse.
    autoCalcFailedRouteIdRef.current = route.id;
    calculateCercaliaRoute(route.id).catch((err) => {
      console.warn('[route detail] auto-calculate falló:', err?.message ?? err);
      setRouteError(err?.message ?? 'No se pudo calcular la ruta');
    });
  }, [route?.id, route?.cercaliaData, calculatingRouteId]);

  if (!route) {
    return (
      <SafeAreaView style={styles.root} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color={Colors.text.primary} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Ruta</Text>
        </View>
        <View style={styles.notFound}>
          {loadingRoute ? (
            <ActivityIndicator color={Colors.orange.dark} />
          ) : (
            <Text style={styles.notFoundText}>Ruta no encontrada</Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const handleCalculateRoute = async () => {
    if (!route) return;
    setRouteError(null);
    try {
      await calculateCercaliaRoute(route.id);
      autoCalcFailedRouteIdRef.current = null;
    } catch (err: any) {
      autoCalcFailedRouteIdRef.current = route.id;
      setRouteError(err?.message ?? 'Error calculando la ruta');
    }
  };

  const isActive = route.status === 'active';
  const isCalculating = calculatingRouteId === route.id;
  const hasRouteData = !!route.cercaliaData;

  const driverPos =
    currentLat !== null && currentLng !== null
      ? { lat: currentLat, lng: currentLng }
      : route.currentLat !== undefined && route.currentLng !== undefined
      ? { lat: route.currentLat, lng: route.currentLng }
      : null;

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.safeHeader}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color={Colors.text.primary} size={24} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Detalle de ruta</Text>
          </View>
          <StatusBadge status={route.status} type="route" />
        </View>
      </SafeAreaView>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {showMap && Number.isFinite(route.origin.coordinates?.lat) && Number.isFinite(route.destination.coordinates?.lat) ? (
          <RouteMapView
            origin={route.origin.coordinates}
            destination={route.destination.coordinates}
            waypoints={route.stops?.map((s) => s.coordinates)}
            geometry={route.cercaliaData?.geometry}
            bounds={route.cercaliaData?.bounds}
            driverPosition={driverPos}
            originLabel={route.origin.name}
            destinationLabel={route.destination.name}
            isLoading={isCalculating}
            height={260}
          />
        ) : showMap && (!Number.isFinite(route.origin.coordinates?.lat) || !Number.isFinite(route.destination.coordinates?.lat)) ? (
          <View style={[styles.mapPlaceholder, { height: 260 }]}>
            <MapPin color={Colors.text.tertiary} size={28} strokeWidth={1.5} />
            <Text style={{ color: Colors.text.tertiary, fontSize: FontSize.sm, marginTop: Spacing.sm, textAlign: 'center' }}>
              Coordenadas no disponibles para esta ruta
            </Text>
          </View>
        ) : (
          <View style={[styles.mapPlaceholder, { height: 260 }]}>
            <ActivityIndicator color={Colors.orange.dark} size="small" />
          </View>
        )}

        {routeError && (
          <View style={styles.errorBanner}>
            <TriangleAlert color={Colors.status.error} size={16} />
            <Text style={styles.errorBannerText}>{routeError}</Text>
          </View>
        )}

        {!hasRouteData && !isCalculating && (
          <AppButton
            label="Calcular ruta ADR con Cercalia"
            onPress={handleCalculateRoute}
            fullWidth
            size="md"
            icon={<RouteIcon color="#fff" size={16} />}
          />
        )}

        {hasRouteData && (
          <View style={styles.routeMetaRow}>
            <View style={styles.routeMetaPill}>
              <Ruler color={Colors.orange.dark} size={14} />
              <Text style={styles.routeMetaValue}>{formatDistanceKm(route.distanceKm)}</Text>
            </View>
            <View style={styles.routeMetaPill}>
              <Clock color={Colors.orange.dark} size={14} />
              <Text style={styles.routeMetaValue}>{formatDurationMin(route.estimatedDurationMin)}</Text>
            </View>
            <TouchableOpacity style={styles.recalcBtn} onPress={handleCalculateRoute} activeOpacity={0.8}>
              <RouteIcon color={Colors.text.secondary} size={13} />
              <Text style={styles.recalcText}>Recalcular</Text>
            </TouchableOpacity>
          </View>
        )}

        <AppCard>
          <View style={styles.stopBlock}>
            <View style={styles.stopRow}>
              <View style={[styles.stopDot, { backgroundColor: Colors.orange.dark }]} />
              <View style={styles.stopContent}>
                <Text style={styles.stopRole}>Origen</Text>
                <Text style={styles.stopName}>{route.origin.name}</Text>
                <Text style={styles.stopAddress}>{route.origin.address}</Text>
                {route.origin.actualArrival && (
                  <Text style={styles.stopTime}>Salida: {new Date(route.origin.actualArrival).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</Text>
                )}
              </View>
            </View>

            <View style={styles.routeMiddle}>
              <View style={styles.verticalDash} />
              <View style={styles.routeStats}>
                <View style={styles.statPill}>
                  <Ruler color={Colors.text.secondary} size={12} />
                  <Text style={styles.statText}>{formatDistanceKm(route.distanceKm)}</Text>
                </View>
                <View style={styles.statPill}>
                  <Clock color={Colors.text.secondary} size={12} />
                  <Text style={styles.statText}>{formatDurationMin(route.estimatedDurationMin)}</Text>
                </View>
              </View>
            </View>

            <View style={styles.stopRow}>
              <View style={[styles.stopDot, { backgroundColor: Colors.status.info }]} />
              <View style={styles.stopContent}>
                <Text style={styles.stopRole}>Destino</Text>
                <Text style={styles.stopName}>{route.destination.name}</Text>
                <Text style={styles.stopAddress}>{route.destination.address}</Text>
                {route.destination.estimatedArrival && (
                  <Text style={styles.stopTime}>
                    ETA: {new Date(route.destination.estimatedArrival).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                )}
              </View>
            </View>
          </View>
        </AppCard>

        {isActive && route.progressPercent !== undefined && (
          <AppCard>
            <View style={styles.progressHeader}>
              <Navigation color={Colors.orange.dark} size={18} />
              <Text style={styles.progressTitle}>Progreso del viaje</Text>
              <Text style={styles.progressPercent}>{route.progressPercent}%</Text>
            </View>
            <View style={styles.progressBarContainer}>
              <LinearGradient
                colors={[Colors.orange.dark, Colors.orange.base]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.progressFill, { width: `${route.progressPercent}%` }]}
              />
            </View>
            <Text style={styles.progressSub}>
              {formatDistanceKm((route.distanceKm * route.progressPercent) / 100)} de {formatDistanceKm(route.distanceKm)} recorridos
            </Text>
          </AppCard>
        )}

        {(isActive || route.status === 'planned') && (
          <GpsTrackingPanel routeId={route.id} />
        )}

        {hasRouteData && route.cercaliaData!.instructions.length > 0 && (
          <InstructionsPanel instructions={route.cercaliaData!.instructions} />
        )}

        <SignageScoreBlock status={route.signageStatus} score={route.signageScore} />

        {route.notes && (
          <AppCard>
            <Text style={styles.notesLabel}>Notas del viaje</Text>
            <Text style={styles.notesText}>{route.notes}</Text>
          </AppCard>
        )}

        {route.documentId && (
          <View style={styles.ctaBlock}>
            <AppButton
              label="Ver documento asociado"
              onPress={() => router.push(`/document/${route.documentId}`)}
              variant="outline"
              fullWidth
              size="md"
              icon={<FileText color={Colors.orange.dark} size={16} />}
            />
          </View>
        )}

        <View style={styles.ctaBlock}>
          {route.status === 'planned' && (
            <AppButton
              label="Iniciar ruta"
              onPress={() => router.push(`/route/${route.id}/navigate` as any)}
              fullWidth
              size="lg"
              icon={<Play color="#fff" size={18} />}
            />
          )}

          {isActive && (
            <AppButton
              label="Continuar navegación"
              onPress={() => router.push(`/route/${route.id}/navigate` as any)}
              fullWidth
              size="lg"
              icon={<Navigation color="#fff" size={18} />}
            />
          )}

          {route.status !== 'completed' && route.status !== 'cancelled' && (
            <AppButton
              label="Validar señalización ADR"
              onPress={() => router.push({ pathname: '/signage/camera', params: { routeId: route.id, position: 'rear' } })}
              variant="secondary"
              fullWidth
              size="md"
              icon={<Camera color={Colors.orange.dark} size={16} />}
            />
          )}

          {isActive && (
            <AppButton
              label="Compartir ruta"
              onPress={() => setShareModalVisible(true)}
              variant="outline"
              fullWidth
              size="md"
              icon={<Share2 color={Colors.orange.dark} size={16} />}
            />
          )}

          {route.status === 'completed' && (
            <View style={styles.completedBanner}>
              <CheckCircle color={Colors.status.success} size={20} />
              <Text style={styles.completedText}>Ruta completada el {route.actualEndTime ? new Date(route.actualEndTime).toLocaleDateString('es-ES') : '—'}</Text>
            </View>
          )}
        </View>
      </ScrollView>

      <ShareRouteModal
        visible={shareModalVisible}
        onClose={() => setShareModalVisible(false)}
        onGenerateLink={handleGenerateLink}
        routeLabel={`${route.origin.name} → ${route.destination.name}`}
      />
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.base,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.md,
  },
  stopBlock: {
    gap: 0,
  },
  stopRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  stopDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: 6,
    flexShrink: 0,
  },
  stopContent: {
    flex: 1,
    gap: 2,
  },
  stopRole: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    fontWeight: FontWeight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stopName: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  stopAddress: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
  },
  stopTime: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    marginTop: 2,
  },
  routeMiddle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 6,
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  verticalDash: {
    width: 1,
    height: 24,
    backgroundColor: Colors.border.default,
  },
  routeStats: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.background.beige,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  statText: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    fontWeight: FontWeight.medium,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  progressTitle: {
    flex: 1,
    fontSize: FontSize.base,
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
  },
  progressPercent: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.orange.dark,
  },
  progressBarContainer: {
    height: 10,
    backgroundColor: Colors.background.beige,
    borderRadius: Radius.full,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  progressFill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  progressSub: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    textAlign: 'right',
  },
  signageBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.base,
    borderRadius: Radius.xl,
    borderWidth: 1,
  },
  signageLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  signageLabel: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
  },
  signageDesc: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  signageScore: {
    fontSize: FontSize['3xl'],
    fontWeight: FontWeight.bold,
  },
  notesLabel: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  notesText: {
    fontSize: FontSize.base,
    color: Colors.text.primary,
    lineHeight: 22,
  },
  ctaBlock: {
    gap: Spacing.sm,
  },
  completedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.status.successBg,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.status.successBorder,
  },
  completedText: {
    fontSize: FontSize.base,
    color: Colors.status.success,
    fontWeight: FontWeight.medium,
    flex: 1,
  },
  mapPlaceholder: {
    width: '100%',
    borderRadius: Radius.xl,
    backgroundColor: Colors.background.beige,
    alignItems: 'center',
    justifyContent: 'center',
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
  gpsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  gpsDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  gpsTitle: {
    flex: 1,
    fontSize: FontSize.base,
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
  },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.status.successBg,
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.status.successBorder,
  },
  liveText: {
    fontSize: 10,
    fontWeight: FontWeight.bold,
    color: Colors.status.success,
    letterSpacing: 0.5,
  },
  coordsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.background.beige,
    borderRadius: Radius.lg,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  coordsText: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
  },
  permissionWarning: {
    backgroundColor: Colors.status.errorBg,
    borderRadius: Radius.lg,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: `${Colors.status.error}33`,
  },
  permissionWarningText: {
    fontSize: FontSize.sm,
    color: Colors.status.error,
    lineHeight: 18,
  },
  gpsError: {
    fontSize: FontSize.sm,
    color: Colors.status.warning,
    marginBottom: Spacing.md,
  },
  gpsActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  gpsBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.lg,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
  },
  gpsBtnStop: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.status.error,
    borderRadius: Radius.lg,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
  },
  gpsBtnPrimaryText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: '#fff',
  },
  gpsBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.background.peach,
    borderRadius: Radius.lg,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.orange.light,
  },
  gpsBtnSecondaryText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.orange.dark,
  },
  gpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  gpsUnavailable: {
    fontSize: FontSize.sm,
    color: Colors.text.tertiary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.status.errorBg,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: `${Colors.status.error}33`,
  },
  errorBannerText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.status.error,
  },
  routeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background.peach,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.orange.light,
  },
  routeMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  routeMetaValue: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  recalcBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.background.beige,
  },
  recalcText: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    fontWeight: FontWeight.medium,
  },
  instructionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  instructionsTitle: {
    flex: 1,
    fontSize: FontSize.base,
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
  },
  instructionsCount: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: Colors.orange.dark,
    backgroundColor: Colors.background.peach,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  instructionsList: {
    gap: Spacing.sm,
  },
  instructionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'flex-start',
  },
  instructionIndex: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.background.beige,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  instructionIndexText: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: Colors.text.secondary,
  },
  instructionContent: {
    flex: 1,
    gap: 2,
  },
  instructionText: {
    fontSize: FontSize.sm,
    color: Colors.text.primary,
    lineHeight: 18,
  },
  instructionMeta: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
  },
  showMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border.light,
    marginTop: Spacing.xs,
  },
  showMoreText: {
    fontSize: FontSize.sm,
    color: Colors.orange.dark,
    fontWeight: FontWeight.semibold,
  },
});
