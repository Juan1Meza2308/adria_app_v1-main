import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Dimensions,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { X, Navigation, AlertTriangle, Play, MapPin, Flag } from 'lucide-react-native';
import RouteMapView from '../../../components/routes/CercaliaWebMap';
import { useRouteStore } from '../../../store/routeStore';
import { useLocationStore } from '../../../store/locationStore';
import { useAuthStore } from '../../../store/authStore';
import { Colors } from '../../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../../constants/theme';
import AppButton from '../../../components/ui/AppButton';

const { width } = Dimensions.get('window');

export default function NavigateScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { routes, startRoute, completeRoute } = useRouteStore();
  const { user } = useAuthStore();
  const { currentLat, currentLng, isTracking, trackingRouteId, startTracking, stopTracking } = useLocationStore();

  const [started, setStarted] = useState(false);
  const [processing, setProcessing] = useState(false);
  const route = routes.find((r) => r.id === id);

  useEffect(() => {
    if (route && route.status === 'active') {
      setStarted(true);
      if (user?.id && (!isTracking || trackingRouteId !== route.id)) {
        startTracking(route.id, user.id).catch((e) => {
          console.error('[navigate] auto-startTracking:', e);
        });
      }
    }
  }, [route, user?.id]);

  if (!route) {
    return (
      <SafeAreaView style={styles.notFound}>
        <Text style={styles.notFoundText}>Ruta no encontrada</Text>
        <AppButton label="Volver" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const handleStart = async () => {
    if (!route || !user?.id) return;
    setProcessing(true);
    try {
      if (route.status === 'planned') {
        await startRoute(route.id);
      }
      await startTracking(route.id, user.id);
      setStarted(true);
    } catch (e: any) {
      Alert.alert('No se pudo iniciar', e?.message ?? 'Error desconocido');
    } finally {
      setProcessing(false);
    }
  };

  const handleComplete = async () => {
    if (!route) return;
    Alert.alert('Finalizar ruta', '¿Confirmas que has llegado al destino? Se detendrá el seguimiento GPS y la ruta quedará completada.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Finalizar',
        style: 'destructive',
        onPress: async () => {
          setProcessing(true);
          try {
            await stopTracking();
            await completeRoute(route.id);
            router.replace({ pathname: '/route/[id]', params: { id: route.id } } as any);
          } catch (e: any) {
            Alert.alert('Error', e?.message ?? 'No se pudo completar la ruta');
          } finally {
            setProcessing(false);
          }
        },
      },
    ]);
  };

  const handleStop = async () => {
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
              <Text style={styles.etaValue}>-- km/h</Text>
              <Text style={styles.etaLabel}>Velocidad</Text>
            </View>
          </View>

          {started ? (
            <TouchableOpacity
              style={[styles.stopBtn, processing && { opacity: 0.6 }]}
              onPress={handleComplete}
              disabled={processing}
            >
              <Flag color="#fff" size={18} />
              <Text style={styles.stopBtnText}>Finalizar ruta</Text>
            </TouchableOpacity>
          ) : (
            <AppButton
              label={processing ? 'Iniciando...' : 'Comenzar viaje'}
              onPress={handleStart}
              isLoading={processing}
              fullWidth
              size="lg"
              icon={<Play color="#fff" size={18} fill="#fff" />}
            />
          )}
        </View>
      </SafeAreaView>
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
    justifyContent: 'flex-start',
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
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Colors.status.success,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  stopBtnText: {
    color: '#fff',
    fontWeight: FontWeight.bold,
    fontSize: FontSize.base,
  },
});
