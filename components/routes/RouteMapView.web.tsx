import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { GeoPoint, RouteBounds } from '../../types/route';
import { Colors } from '../../constants/colors';
import { FontSize, Radius, Spacing } from '../../constants/theme';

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

export default function RouteMapView({
  originLabel = 'Origen',
  destinationLabel = 'Destino',
  height = 280,
}: RouteMapViewProps) {
  return (
    <View style={[styles.placeholder, { height }]}>
      <MapPin color={Colors.text.tertiary} size={24} />
      <Text style={styles.title}>Mapa no disponible en web</Text>
      <Text style={styles.sub}>{originLabel} → {destinationLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    width: '100%',
    borderRadius: Radius.xl,
    backgroundColor: Colors.background.beige,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  title: {
    fontSize: FontSize.sm,
    color: Colors.text.tertiary,
  },
  sub: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
  },
});
