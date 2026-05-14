import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Dimensions,
  Alert,
  InteractionManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { X, Navigation, AlertTriangle, Play, MapPin, Share2 } from 'lucide-react-native';
import RouteMapView from '../../../components/routes/CercaliaWebMap';
import ShareRouteModal from '../../../components/routes/ShareRouteModal';
import { useRouteStore } from '../../../store/routeStore';
import { useLocationStore } from '../../../store/locationStore';
import { useAuthStore } from '../../../store/authStore';
import { Colors } from '../../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../../constants/theme';
import AppButton from '../../../components/ui/AppButton';
import type { GeoPoint, RouteStep } from '../../../types/route';
import { formatDistanceKm, formatDurationMin, formatDistanceM } from '../../../utils/format';

// Distancia en metros entre dos coordenadas (fórmula Haversine)
function haversineM(a: GeoPoint, b: GeoPoint): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Deriva la ubicación de cada maniobra caminando la polyline por distancia acumulada.
// Cercalia no entrega coordenadas por paso, así que las interpolamos desde geometry + distanceM.
function buildTurnPoints(geometry: GeoPoint[], instructions: RouteStep[]): GeoPoint[] {
  if (geometry.length < 2 || !instructions.length) return [];

  const cum: number[] = [0];
  for (let i = 1; i < geometry.length; i++) {
    cum.push(cum[i - 1] + haversineM(geometry[i - 1], geometry[i]));
  }
  const totalLen = cum[cum.length - 1];

  const turns: GeoPoint[] = [];
  let target = 0;
  for (const step of instructions) {
    target += step.distanceM;
    const t = Math.min(target, totalLen);
    let idx = 0;
    while (idx < cum.length - 1 && cum[idx + 1] < t) idx++;
    const a = geometry[idx];
    const b = geometry[Math.min(idx + 1, geometry.length - 1)];
    const segLen = cum[Math.min(idx + 1, cum.length - 1)] - cum[idx];
    const frac = segLen > 0 ? (t - cum[idx]) / segLen : 0;
    turns.push({
      lat: a.lat + (b.lat - a.lat) * frac,
      lng: a.lng + (b.lng - a.lng) * frac,
    });
  }
  return turns;
}

const TURN_REACHED_M = 40; // distancia a la que consideramos "pasada" la maniobra
const OVERSHOOT_MARGIN_M = 30; // el siguiente giro debe estar al menos tanto más cerca
const DESTINATION_REACHED_M = 60; // distancia al destino para considerar "has llegado"

const { width } = Dimensions.get('window');

export default function NavigateScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { routes, updateRouteStatus, shareRoute, calculateCercaliaRoute } = useRouteStore();
  const {
    currentLat,
    currentLng,
    currentSpeed,
    isTracking,
    trackingRouteId,
    permissionDenied,
    error: locationError,
    startTracking,
    stopTracking,
    syncTrackingState,
    fetchCurrentPosition,
    startLiveUpdates,
    stopLiveUpdates,
  } = useLocationStore();
  const { driver } = useAuthStore();

  const [started, setStarted] = useState(false);
  const [startingInFlight, setStartingInFlight] = useState(false); // evita doble-tap
  const [stoppingInFlight, setStoppingInFlight] = useState(false); // evita doble-tap
  const [arrivalPrompted, setArrivalPrompted] = useState(false); // evita repetir alerta de llegada
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [showMap, setShowMap] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const route = routes.find((r) => r.id === id);

  // Montar el WebView solo tras terminar la animación de entrada; destruirlo al salir
  // para que no compita con la animación de back y congele la UI.
  useFocusEffect(
    useCallback(() => {
      const task = InteractionManager.runAfterInteractions(() => setShowMap(true));
      return () => { task.cancel(); setShowMap(false); };
    }, []),
  );

  // Si la ruta no tiene trazado Cercalia (edge-case: se entró directo sin pasar por detalle),
  // calcularlo aquí también para que el mapa muestre la línea.
  useEffect(() => {
    if (!route || route.cercaliaData) return;
    const { lat: oLat, lng: oLng } = route.origin.coordinates;
    const { lat: dLat, lng: dLng } = route.destination.coordinates;
    if (!Number.isFinite(oLat) || !Number.isFinite(oLng) || !Number.isFinite(dLat) || !Number.isFinite(dLng)) {
      setCalcError('Esta ruta no tiene coordenadas válidas. Edítala desde la web para añadir origen y destino correctos.');
      return;
    }
    if (!oLat || !oLng || !dLat || !dLng) {
      setCalcError('Coordenadas de origen o destino no disponibles.');
      return;
    }
    calculateCercaliaRoute(route.id).catch((e: any) => {
      setCalcError(e?.message ?? 'No se pudo calcular la ruta. Comprueba tu conexión e inténtalo desde el detalle de ruta.');
    });
  }, [route?.id]);

  const handleGenerateLink = useCallback(async () => {
    if (!id) throw new Error('Ruta no disponible');
    return shareRoute(id);
  }, [id, shareRoute]);

  // Puntos de cada maniobra sobre la polyline (memoizados por ruta)
  const turnPoints = useMemo(
    () =>
      buildTurnPoints(
        route?.cercaliaData?.geometry ?? [],
        route?.cercaliaData?.instructions ?? []
      ),
    [route?.cercaliaData]
  );

  // Reset del paso actual cuando cambia la ruta
  useEffect(() => {
    setCurrentStepIndex(0);
    setArrivalPrompted(false);
  }, [route?.id]);

  // Clamp: si cambia el número de pasos (recálculo de ruta) y el índice queda fuera, re-encuadra
  useEffect(() => {
    if (turnPoints.length === 0) {
      if (currentStepIndex !== 0) setCurrentStepIndex(0);
    } else if (currentStepIndex > turnPoints.length - 1) {
      setCurrentStepIndex(turnPoints.length - 1);
    }
  }, [turnPoints.length, currentStepIndex]);

  // Detección de proximidad: avanzar al siguiente paso cuando llegamos al turno
  useEffect(() => {
    if (!started) return;
    if (currentLat == null || currentLng == null) return;
    if (!turnPoints.length) return;
    if (currentStepIndex >= turnPoints.length - 1) return;

    const here = { lat: currentLat, lng: currentLng };
    const distCurrent = haversineM(here, turnPoints[currentStepIndex]);

    // Umbral de llegada: pasamos al siguiente paso
    if (distCurrent < TURN_REACHED_M) {
      setCurrentStepIndex((i) => Math.min(i + 1, turnPoints.length - 1));
      return;
    }

    // Fallback por "overshoot": entre dos actualizaciones GPS podemos saltarnos
    // la maniobra (a 90km/h hay ~250m en 10s). Si el siguiente giro está claramente
    // más cerca que el actual, es que ya lo hemos pasado.
    const next = turnPoints[currentStepIndex + 1];
    if (next) {
      const distNext = haversineM(here, next);
      if (distNext + OVERSHOOT_MARGIN_M < distCurrent) {
        setCurrentStepIndex((i) => Math.min(i + 1, turnPoints.length - 1));
      }
    }
  }, [currentLat, currentLng, started, turnPoints, currentStepIndex]);

  // Sync tracking state + fetch initial position on mount
  useEffect(() => {
    syncTrackingState();
    fetchCurrentPosition();
  }, []);

  // Live watch (5s) mientras esta pantalla esté montada.
  // El background task (5 min) sigue corriendo aparte para el heartbeat a Firestore.
  useEffect(() => {
    startLiveUpdates();
    return () => {
      stopLiveUpdates();
    };
  }, []);

  // Si la ruta ya está activa, asegúrate de que el tracking esté en marcha.
  // Deps por id/status para no re-ejecutar en cada update de posición (route es ref nueva).
  useEffect(() => {
    if (!route || !driver) return;
    if (route.status === 'active') {
      setStarted(true);
      if (!isTracking || trackingRouteId !== route.id) {
        // Auto-resume tracking: si falla (permisos denegados, GPS off), loggeamos y
        // el effect de `permissionDenied` + `locationError` mostrará el Alert al usuario.
        startTracking(route.id, driver.id).catch((e) => {
          console.error('[navigate] auto-resume startTracking falló:', e?.message ?? e);
        });
      }
    }
  }, [route?.id, route?.status, driver?.id]);

  // Mostrar alerta si falla el permiso
  useEffect(() => {
    if (permissionDenied && locationError) {
      Alert.alert('Permiso de ubicación', locationError);
    }
  }, [permissionDenied, locationError]);

  // ref al último handleStop para que el effect de llegada no capture uno obsoleto
  const handleStopRef = useRef<() => Promise<void>>(async () => {});

  // Detección de llegada al destino → sugerir finalizar (una vez por sesión de ruta)
  useEffect(() => {
    if (!route) return;
    if (!started || arrivalPrompted || stoppingInFlight) return;
    if (currentLat == null || currentLng == null) return;

    const distToDest = haversineM(
      { lat: currentLat, lng: currentLng },
      route.destination.coordinates
    );
    if (distToDest < DESTINATION_REACHED_M) {
      setArrivalPrompted(true);
      Alert.alert(
        'Has llegado a destino',
        `¿Finalizar el viaje a ${route.destination.name}?`,
        [
          { text: 'Todavía no', style: 'cancel' },
          {
            text: 'Finalizar',
            style: 'default',
            onPress: () => handleStopRef.current(),
          },
        ]
      );
    }
  }, [
    currentLat,
    currentLng,
    started,
    arrivalPrompted,
    stoppingInFlight,
    route?.id,
    route?.destination.coordinates.lat,
    route?.destination.coordinates.lng,
    route?.destination.name,
  ]);

  if (!route) {
    return (
      <SafeAreaView style={styles.notFound}>
        <Text style={styles.notFoundText}>Ruta no encontrada</Text>
        <AppButton label="Volver" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  if (calcError) {
    return (
      <SafeAreaView style={styles.notFound}>
        <AlertTriangle color={Colors.status.warning} size={48} strokeWidth={1.5} />
        <Text style={[styles.notFoundText, { textAlign: 'center', marginTop: 16 }]}>{calcError}</Text>
        <AppButton label="Volver al detalle" onPress={() => router.back()} style={{ marginTop: 16 }} />
      </SafeAreaView>
    );
  }

  const isCompleted = route.status === 'completed';
  const isCancelled = route.status === 'cancelled';

  const handleStart = async () => {
    if (!driver) {
      Alert.alert('Error', 'No se ha podido identificar al conductor.');
      return;
    }
    if (isCompleted || isCancelled) {
      Alert.alert('Ruta cerrada', 'Esta ruta ya ha finalizado y no puede reanudarse.');
      return;
    }
    if (startingInFlight || started) return; // doble-tap guard

    setStartingInFlight(true);
    setStarted(true);
    setCurrentStepIndex(0);
    setArrivalPrompted(false);

    try {
      let ok = false;
      try {
        ok = await startTracking(route.id, driver.id);
      } catch (e) {
        console.error('[Navigate] startTracking threw:', e);
        ok = false;
      }

      if (!ok) {
        setStarted(false);
        if (!permissionDenied) {
          Alert.alert('Error', 'No se pudo iniciar el rastreo GPS.');
        }
        return;
      }

      // Solo escribir en Firestore si el status cambia (evita writes redundantes)
      if (route.status !== 'active') {
        try {
          await updateRouteStatus(route.id, 'active');
        } catch {
          Alert.alert(
            'Aviso',
            'No se pudo actualizar el estado de la ruta en el servidor. El rastreo continúa activo.'
          );
        }
      }
    } finally {
      setStartingInFlight(false);
    }
  };

  const handleStop = async () => {
    if (stoppingInFlight) return; // doble-tap guard
    setStoppingInFlight(true);

    try {
      try {
        await stopTracking();
      } catch (e) {
        console.error('[Navigate] stopTracking threw:', e);
      }

      if (route.status !== 'completed') {
        try {
          await updateRouteStatus(route.id, 'completed');
        } catch {
          Alert.alert('Aviso', 'No se pudo marcar la ruta como completada en el servidor.');
        }
      }
    } finally {
      setStoppingInFlight(false);
      router.back();
    }
  };

  // Mantén el ref al último handleStop para el callback del Alert de llegada
  handleStopRef.current = handleStop;

  // Instrucción activa: la del paso actual, o un fallback genérico hacia el destino.
  const activeStep = route.cercaliaData?.instructions?.[currentStepIndex];
  const activeTurn = turnPoints[currentStepIndex];

  const liveDistanceM =
    activeTurn && currentLat != null && currentLng != null
      ? haversineM({ lat: currentLat, lng: currentLng }, activeTurn)
      : null;

  // Distancia en vivo al destino (para fallback sin Cercalia)
  const liveDistanceToDestM =
    currentLat != null && currentLng != null
      ? haversineM({ lat: currentLat, lng: currentLng }, route.destination.coordinates)
      : null;

  const nextInstruction = activeStep
    ? {
        text: activeStep.text,
        distanceM: liveDistanceM ?? activeStep.distanceM,
      }
    : {
        text: `Dirígete a ${route.destination.name}`,
        distanceM: liveDistanceToDestM ?? route.distanceKm * 1000,
      };

  const driverPos = currentLat !== null && currentLng !== null
    ? { lat: currentLat, lng: currentLng }
    : route.currentLat !== undefined && route.currentLng !== undefined
    ? { lat: route.currentLat, lng: route.currentLng }
    : null;

  const speedKmh =
    currentSpeed !== null && isTracking && trackingRouteId === route.id
      ? Math.round(currentSpeed * 3.6)
      : null;

  return (
    <View style={styles.root}>
      {/* MAPA A PANTALLA COMPLETA */}
      <View style={StyleSheet.absoluteFill}>
        {showMap && (
          <RouteMapView
            origin={route.origin.coordinates}
            destination={route.destination.coordinates}
            waypoints={route.stops?.map((s) => s.coordinates)}
            geometry={route.cercaliaData?.geometry}
            bounds={route.cercaliaData?.bounds}
            driverPosition={driverPos}
            height={Dimensions.get('window').height}
          />
        )}
      </View>

      {/* OVERLAYS */}
      <SafeAreaView edges={['top']} style={styles.topOverlay} pointerEvents="box-none">
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
            <X color={Colors.text.primary} size={24} />
          </TouchableOpacity>
          {started && (
            <TouchableOpacity
              onPress={() => setShareModalVisible(true)}
              style={styles.shareBtn}
            >
              <Share2 color={Colors.orange.dark} size={20} />
              <Text style={styles.shareBtnText}>Compartir</Text>
            </TouchableOpacity>
          )}
        </View>

        {started && (
          <View style={styles.instructionBanner}>
            <View style={styles.instructionIcon}>
              <Navigation color="#fff" size={28} />
            </View>
            <View style={styles.instructionContent}>
              <Text style={styles.instructionDistance}>
                {nextInstruction.distanceM > 1000
                  ? `${(nextInstruction.distanceM / 1000).toFixed(1)} km`
                  : `${Math.round(nextInstruction.distanceM)} m`}
              </Text>
              <Text style={styles.instructionText} numberOfLines={2}>
                {nextInstruction.text}
              </Text>
            </View>
          </View>
        )}
      </SafeAreaView>

      <SafeAreaView edges={['bottom']} style={styles.bottomOverlay} pointerEvents="box-none">
        
        {route.signageStatus !== 'compliant' && (
          <View style={styles.warningPill}>
            <AlertTriangle color={Colors.status.warning} size={16} />
            <Text style={styles.warningText}>Señalización ADR sin validar o no conforme</Text>
          </View>
        )}

        <View style={styles.bottomCard}>
          <View style={styles.etaRow}>
            <View style={styles.etaStat}>
              <Text style={styles.etaValue}>
                {formatDurationMin(route.estimatedDurationMin)}
              </Text>
              <Text style={styles.etaLabel}>Restante</Text>
            </View>
            <View style={styles.etaDivider} />
            <View style={styles.etaStat}>
              <Text style={styles.etaValue}>{formatDistanceKm(route.distanceKm)}</Text>
              <Text style={styles.etaLabel}>Distancia</Text>
            </View>
            <View style={styles.etaDivider} />
            <View style={styles.etaStat}>
              <Text style={styles.etaValue}>
                {speedKmh !== null ? `${speedKmh} km/h` : '-- km/h'}
              </Text>
              <Text style={styles.etaLabel}>Velocidad</Text>
            </View>
          </View>

          {isCompleted || isCancelled ? (
            <View style={[styles.stopBtn, { backgroundColor: Colors.background.cream }]}>
              <Text style={styles.stopBtnText}>
                {isCompleted ? 'Ruta finalizada' : 'Ruta cancelada'}
              </Text>
            </View>
          ) : started ? (
            <TouchableOpacity
              style={styles.stopBtn}
              onPress={handleStop}
              disabled={stoppingInFlight}
            >
              <Text style={styles.stopBtnText}>
                {stoppingInFlight ? 'Finalizando…' : 'Finalizar viaje'}
              </Text>
            </TouchableOpacity>
          ) : (
            <AppButton
              label={startingInFlight ? 'Iniciando…' : 'Comenzar viaje'}
              onPress={handleStart}
              fullWidth
              size="lg"
              disabled={startingInFlight}
              icon={<Play color="#fff" size={18} fill="#fff" />}
            />
          )}
        </View>
      </SafeAreaView>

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
  root: { flex: 1, backgroundColor: Colors.background.cream },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  notFoundText: { fontSize: FontSize.lg, color: Colors.text.secondary },
  
  topOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    zIndex: 10,
    paddingHorizontal: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
    marginTop: Spacing.sm,
  },
  closeBtn: {
    width: 44, height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
    ...Shadow.md,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    height: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: 22,
    backgroundColor: '#fff',
    ...Shadow.md,
  },
  shareBtnText: {
    color: Colors.orange.dark,
    fontWeight: FontWeight.semibold,
    fontSize: FontSize.sm,
  },
  
  instructionBanner: {
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    ...Shadow.lg,
  },
  instructionIcon: {
    width: 48, height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
    marginRight: Spacing.md,
  },
  instructionContent: { flex: 1 },
  instructionDistance: {
    color: '#fff', fontSize: FontSize.xl, fontWeight: FontWeight.bold,
  },
  instructionText: {
    color: 'rgba(255,255,255,0.9)', fontSize: FontSize.base, lineHeight: 22,
  },

  bottomOverlay: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    zIndex: 10,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  warningPill: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.status.warningBg,
    alignSelf: 'center',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    marginBottom: Spacing.md,
    borderWidth: 1, borderColor: Colors.status.warningBorder,
    ...Shadow.sm,
  },
  warningText: { color: Colors.status.warning, fontWeight: FontWeight.bold, fontSize: FontSize.xs },
  
  bottomCard: {
    backgroundColor: '#fff',
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    ...Shadow.lg,
  },
  etaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  etaStat: {
    flex: 1,
    alignItems: 'center',
  },
  etaValue: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  etaLabel: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  etaDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.border.light,
  },
  stopBtn: {
    backgroundColor: Colors.status.errorBg,
    borderWidth: 1, borderColor: Colors.status.errorBorder,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    width: '100%',
  },
  stopBtnText: {
    color: Colors.status.error,
    fontWeight: FontWeight.bold,
    fontSize: FontSize.base,
  },
});
