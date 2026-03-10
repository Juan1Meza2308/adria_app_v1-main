import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Platform, ActivityIndicator } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, Region } from 'react-native-maps';
import { MapPin, Navigation } from 'lucide-react-native';
import { GeoPoint, RouteBounds } from '../../types/route';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Radius, Shadow, Spacing } from '../../constants/theme';

interface RouteMapViewProps {
  origin: GeoPoint;
  destination: GeoPoint;
  waypoints?: GeoPoint[];
  geometry?: GeoPoint[];
  driverPosition?: GeoPoint | null;
  bounds?: RouteBounds | null;
  isLoading?: boolean;
  originLabel?: string;
  destinationLabel?: string;
  height?: number;
}

function regionFromBounds(bounds: RouteBounds): Region {
  const latDelta = (bounds.maxLat - bounds.minLat) * 1.25;
  const lngDelta = (bounds.maxLng - bounds.minLng) * 1.25;
  return {
    latitude: (bounds.minLat + bounds.maxLat) / 2,
    longitude: (bounds.minLng + bounds.maxLng) / 2,
    latitudeDelta: Math.max(latDelta, 0.05),
    longitudeDelta: Math.max(lngDelta, 0.05),
  };
}

function regionFromPoints(points: GeoPoint[]): Region {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latDelta = (maxLat - minLat) * 1.25;
  const lngDelta = (maxLng - minLng) * 1.25;
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(latDelta, 0.05),
    longitudeDelta: Math.max(lngDelta, 0.05),
  };
}

export default function RouteMapView({
  origin,
  destination,
  waypoints,
  geometry,
  driverPosition,
  bounds,
  isLoading = false,
  originLabel = 'Origen',
  destinationLabel = 'Destino',
  height = 280,
}: RouteMapViewProps) {
  const mapRef = useRef<MapView>(null);

  const initialRegion = bounds
    ? regionFromBounds(bounds)
    : regionFromPoints([origin, destination, ...(waypoints ?? [])]);

  useEffect(() => {
    if (!mapRef.current) return;
    if (bounds) {
      mapRef.current.animateToRegion(regionFromBounds(bounds), 600);
    }
  }, [bounds]);

  useEffect(() => {
    if (!mapRef.current || !driverPosition) return;
    mapRef.current.animateToRegion(
      {
        latitude: driverPosition.lat,
        longitude: driverPosition.lng,
        latitudeDelta: 0.04,
        longitudeDelta: 0.04,
      },
      400
    );
  }, [driverPosition]);

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.webPlaceholder, { height }]}>
        <MapPin color={Colors.text.tertiary} size={24} />
        <Text style={styles.webPlaceholderText}>Mapa disponible en la app nativa</Text>
      </View>
    );
  }

  const polylineCoords =
    geometry && geometry.length > 0
      ? geometry.map((p) => ({ latitude: p.lat, longitude: p.lng }))
      : null;

  return (
    <View style={[styles.container, { height }]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_DEFAULT}
        initialRegion={initialRegion}
        showsUserLocation={false}
        showsCompass={false}
        showsScale={false}
        mapType="standard"
      >
        {polylineCoords && (
          <Polyline
            coordinates={polylineCoords}
            strokeColor={Colors.orange.dark}
            strokeWidth={4}
            lineCap="round"
            lineJoin="round"
          />
        )}

        <Marker
          coordinate={{ latitude: origin.lat, longitude: origin.lng }}
          title={originLabel}
          pinColor={Colors.orange.dark}
        />

        {waypoints?.map((wp, i) => (
          <Marker
            key={`wp-${i}`}
            coordinate={{ latitude: wp.lat, longitude: wp.lng }}
            title={`Parada ${i + 1}`}
            pinColor={Colors.status.warning}
          />
        ))}

        <Marker
          coordinate={{ latitude: destination.lat, longitude: destination.lng }}
          title={destinationLabel}
          pinColor={Colors.status.info}
        />

        {driverPosition && (
          <Marker
            coordinate={{ latitude: driverPosition.lat, longitude: driverPosition.lng }}
            title="Conductor"
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={styles.driverMarker}>
              <Navigation color="#fff" size={14} strokeWidth={2.5} />
            </View>
          </Marker>
        )}
      </MapView>

      {isLoading && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator color={Colors.orange.dark} size="small" />
            <Text style={styles.loadingText}>Calculando ruta ADR...</Text>
          </View>
        </View>
      )}

      {!geometry && !isLoading && (
        <View style={styles.noRouteBadge}>
          <Text style={styles.noRouteText}>Sin trazado — pulsa "Calcular ruta"</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: Radius.xl,
    overflow: 'hidden',
    ...Shadow.md,
  },
  map: {
    flex: 1,
  },
  webPlaceholder: {
    width: '100%',
    borderRadius: Radius.xl,
    backgroundColor: Colors.background.beige,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  webPlaceholderText: {
    fontSize: FontSize.sm,
    color: Colors.text.tertiary,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,247,238,0.75)',
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background.white,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    ...Shadow.sm,
  },
  loadingText: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    fontWeight: FontWeight.medium,
  },
  noRouteBadge: {
    position: 'absolute',
    bottom: Spacing.sm,
    left: Spacing.sm,
    right: Spacing.sm,
    backgroundColor: 'rgba(26,26,26,0.6)',
    borderRadius: Radius.full,
    paddingVertical: 6,
    alignItems: 'center',
  },
  noRouteText: {
    fontSize: FontSize.xs,
    color: '#fff',
    fontWeight: FontWeight.medium,
  },
  driverMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.orange.dark,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    ...Shadow.md,
  },
});
