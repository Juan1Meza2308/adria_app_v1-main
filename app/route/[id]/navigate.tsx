import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { X, Navigation, AlertTriangle, Play, MapPin, Share2 } from 'lucide-react-native';
import RouteMapView from '../../../components/routes/RouteMapView';
import ShareRouteModal from '../../../components/routes/ShareRouteModal';
import { useRouteStore } from '../../../store/routeStore';
import { useLocationStore } from '../../../store/locationStore';
import { Colors } from '../../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../../constants/theme';
import AppButton from '../../../components/ui/AppButton';

const { width } = Dimensions.get('window');

export default function NavigateScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { routes, shareRoute } = useRouteStore();
  const { currentLat, currentLng, currentSpeed, isTracking, trackingRouteId, startTracking, stopTracking } = useLocationStore();

  const [started, setStarted] = useState(false);
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const route = routes.find((r) => r.id === id);

  const handleGenerateLink = useCallback(async () => {
    if (!id) throw new Error('Ruta no disponible');
    return shareRoute(id);
  }, [id, shareRoute]);

  useEffect(() => {
    if (route && route.status === 'active') {
      setStarted(true);
      if (!isTracking || trackingRouteId !== route.id) {
        // En un caso real, necesitaríamos el userId, aquí sólo lo iniciamos si no estaba
        // startTracking(route.id, 'user-id');
      }
    }
  }, [route]);

  if (!route) {
    return (
      <SafeAreaView style={styles.notFound}>
        <Text style={styles.notFoundText}>Ruta no encontrada</Text>
        <AppButton label="Volver" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const handleStart = async () => {
    // Aquí pondríamos updateRouteStatus('active') en Firebase
    setStarted(true);
    // startTracking(route.id, userId);
  };

  const handleStop = async () => {
    // stopTracking();
    router.back();
  };

  const nextInstruction = route.cercaliaData?.instructions[0] || {
    text: `Dirígete a ${route.destination.name}`,
    distanceM: route.distanceKm * 1000,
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
        <RouteMapView
          origin={route.origin.coordinates}
          destination={route.destination.coordinates}
          waypoints={route.stops?.map((s) => s.coordinates)}
          geometry={route.cercaliaData?.geometry}
          bounds={route.cercaliaData?.bounds}
          driverPosition={driverPos}
          height={Dimensions.get('window').height}
        />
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
                  : `${nextInstruction.distanceM} m`}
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
                {Math.floor(route.estimatedDurationMin / 60)}h {route.estimatedDurationMin % 60}m
              </Text>
              <Text style={styles.etaLabel}>Restante</Text>
            </View>
            <View style={styles.etaDivider} />
            <View style={styles.etaStat}>
              <Text style={styles.etaValue}>{route.distanceKm} km</Text>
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

          {started ? (
            <TouchableOpacity style={styles.stopBtn} onPress={handleStop}>
              <Text style={styles.stopBtnText}>Finalizar viaje</Text>
            </TouchableOpacity>
          ) : (
            <AppButton
              label="Comenzar viaje"
              onPress={handleStart}
              fullWidth
              size="lg"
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
