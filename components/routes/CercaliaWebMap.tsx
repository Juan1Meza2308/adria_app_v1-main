/**
 * CercaliaWebMap — mapa de Cercalia via WebView.
 *
 * Mantiene la misma API que el antiguo `RouteMapView` (react-native-maps) para ser
 * un drop-in replacement, pero renderiza un mapa de **Cercalia Maps GL v1.0** —
 * idéntico al que usa Adria Web.
 *
 * SDK + key: coincide con la web (`index.html` + `services/cercaliaService.ts`).
 * - JS:  https://maps.cercalia.com/gl/v1.0/cercaliagl.js?key=<KEY>
 * - CSS: https://maps.cercalia.com/gl/v1.0/cercaliagl.css
 *
 * Ventajas vs Google Maps:
 *  - No necesita API key de Google Maps.
 *  - Muestra las mismas restricciones viarias para camiones ADR (peso, altura, tunnel code).
 *  - Consistente con la web (mismo motor de rutas + mismo estilo visual).
 */
import React, { useMemo, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { MapPin } from 'lucide-react-native';
import { GeoPoint, RouteBounds } from '../../types/route';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Radius, Shadow, Spacing } from '../../constants/theme';

// La misma key que la web. Si un día queremos rotarla, cambiarla también aquí
// y en Adria Web (`index.html:16` + `services/cercaliaService.ts:532`).
const CERCALIA_KEY =
  process.env.EXPO_PUBLIC_CERCALIA_KEY ??
  '78b387ec17925d916d6b8094a1bac0ff77eee9a427e39f7a74c8276d300979c1';

interface Props {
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

function pointsToWkt(points: GeoPoint[]): string {
  return `LINESTRING(${points.map((p) => `${p.lng} ${p.lat}`).join(',')})`;
}

/**
 * HTML mínimo que inicializa el mapa y expone `window.adriaMap` con helpers
 * `setRoute`, `setDriver`, `fitBounds`. El cliente (WebView) usa `injectJavaScript`
 * para llamarlos sin recargar.
 */
function buildHtml(params: {
  origin: GeoPoint;
  destination: GeoPoint;
  initialCenter: GeoPoint;
  initialZoom: number;
}): string {
  const colorLine = Colors.orange.dark;
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <link rel="stylesheet" href="https://maps.cercalia.com/gl/v1.0/cercaliagl.css">
  <script src="https://maps.cercalia.com/gl/v1.0/cercaliagl.js?key=${CERCALIA_KEY}"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #f5f5f4; }
    .pin {
      width: 22px; height: 22px; border-radius: 50%;
      border: 3px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.3);
    }
    .pin.origin { background: #16A34A; }
    .pin.destination { background: #DC2626; }
    .pin.waypoint { background: #D97706; }
    .pin.driver {
      background: ${colorLine};
      width: 24px; height: 24px;
      position: relative;
    }
    .pin.driver::after {
      content: ""; position: absolute; inset: -8px; border-radius: 50%;
      border: 2px solid ${colorLine}; opacity: 0.4;
      animation: pulse 2s ease-out infinite;
    }
    @keyframes pulse { 0% { transform: scale(0.8); opacity: 0.7; } 100% { transform: scale(2.2); opacity: 0; } }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    (function () {
      var post = function (type, payload) {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, payload: payload }));
        }
      };

      // El SDK expone tanto cercaliagl como cercalia (alias). Usamos el que esté.
      function gl() { return (typeof cercaliagl !== 'undefined') ? cercaliagl : (typeof cercalia !== 'undefined' ? cercalia : null); }

      function boot() {
        var G = gl();
        if (!G) { setTimeout(boot, 80); return; }

        var map;
        try {
          map = new G.Map({
            target: 'map',
            center: new G.LonLat(${params.initialCenter.lng}, ${params.initialCenter.lat}),
            zoom: ${params.initialZoom}
          });
        } catch (e) {
          post('error', { stage: 'init', msg: String(e && e.message || e) });
          return;
        }

        var state = {
          mapReady: false,
          pendingRoute: null,
          pendingWaypoints: null,
          pendingBounds: null,
          routeFeature: null,
          originMarker: null,
          destMarker: null,
          waypointMarkers: [],
          driverMarker: null,
        };

        function createEl(cls) {
          var el = document.createElement('div');
          el.className = 'pin ' + cls;
          return el;
        }

        function setMarker(current, coords, cls) {
          try {
            if (current) { map.removeMarker(current); }
            if (!coords) return null;
            var G = gl();
            var marker = new G.Marker({
              position: new G.LonLat(coords.lng, coords.lat),
              element: createEl(cls),
            });
            map.addMarker(marker);
            return marker;
          } catch (e) {
            post('error', { stage: 'setMarker', msg: String(e && e.message || e) });
            return null;
          }
        }

        function drawRouteNow(geometryPoints) {
          try {
            if (state.routeFeature) { try { map.removeFeature(state.routeFeature); } catch (_) {} state.routeFeature = null; }
            if (!geometryPoints || geometryPoints.length < 2) return;
            var G = gl();
            var wkt = 'LINESTRING(' + geometryPoints.map(function (p) { return p.lng + ' ' + p.lat; }).join(',') + ')';
            // Web usa new cercalia.Feature(...): cercalia es alias global de cercaliagl.
            var ctor = (typeof cercalia !== 'undefined' && cercalia.Feature) ? cercalia.Feature : G.Feature;
            state.routeFeature = new ctor({
              id: 'calculated-route',
              wkt: wkt,
              strokeColor: '${colorLine}',
              strokeWidth: 5,
              strokeOpacity: 0.9,
            });
            map.addFeature(state.routeFeature);
            post('route-drawn', { points: geometryPoints.length });
          } catch (e) {
            post('error', { stage: 'drawRoute', msg: String(e && e.message || e) });
          }
        }

        function fitBoundsNow(b) {
          try {
            var G = gl();
            map.fitBounds([
              new G.LonLat(b.minLng, b.minLat),
              new G.LonLat(b.maxLng, b.maxLat),
            ], { padding: 40 });
          } catch (e) {
            post('error', { stage: 'fitBounds', msg: String(e && e.message || e) });
          }
        }

        window.adriaMap = {
          setOriginDestination: function (origin, destination) {
            state.originMarker = setMarker(state.originMarker, origin, 'origin');
            state.destMarker = setMarker(state.destMarker, destination, 'destination');
          },
          setWaypoints: function (waypoints) {
            try {
              state.waypointMarkers.forEach(function (m) { map.removeMarker(m); });
              state.waypointMarkers = [];
              var G = gl();
              (waypoints || []).forEach(function (wp) {
                var m = new G.Marker({
                  position: new G.LonLat(wp.lng, wp.lat),
                  element: createEl('waypoint'),
                });
                map.addMarker(m);
                state.waypointMarkers.push(m);
              });
            } catch (e) { post('error', { stage: 'setWaypoints', msg: String(e && e.message || e) }); }
          },
          setRoute: function (geometryPoints) {
            if (!state.mapReady) { state.pendingRoute = geometryPoints; return; }
            drawRouteNow(geometryPoints);
          },
          setDriver: function (pos) {
            state.driverMarker = setMarker(state.driverMarker, pos, 'driver');
          },
          fitBounds: function (b) {
            if (!b) return;
            if (!state.mapReady) { state.pendingBounds = b; return; }
            fitBoundsNow(b);
          },
          center: function (pos, zoom) {
            try { var G = gl(); map.setCenter(new G.LonLat(pos.lng, pos.lat)); } catch (e) {}
            if (zoom) { try { map.setZoom(zoom); } catch (e) {} }
          },
        };

        function onReady() {
          state.mapReady = true;
          window.adriaMap.setOriginDestination(
            { lat: ${params.origin.lat}, lng: ${params.origin.lng} },
            { lat: ${params.destination.lat}, lng: ${params.destination.lng} }
          );
          if (state.pendingRoute) { drawRouteNow(state.pendingRoute); state.pendingRoute = null; }
          if (state.pendingBounds) { fitBoundsNow(state.pendingBounds); state.pendingBounds = null; }
          post('ready', {});
        }

        // Cercalia GL dispara 'load'; si no lo expone, caemos en timer.
        var triggered = false;
        function fire() { if (triggered) return; triggered = true; onReady(); }

        try {
          if (typeof map.on === 'function') {
            map.on('load', fire);
          }
        } catch (e) { /* no-op */ }
        // Safety net: algunos builds del SDK no emiten 'load'.
        setTimeout(fire, 1500);
      }

      boot();
    })();
    true;
  </script>
</body>
</html>`;
}

function computeBounds(points: GeoPoint[]): RouteBounds | null {
  const valid = points.filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng));
  if (valid.length === 0) return null;
  return {
    minLat: Math.min(...valid.map((p) => p.lat)),
    maxLat: Math.max(...valid.map((p) => p.lat)),
    minLng: Math.min(...valid.map((p) => p.lng)),
    maxLng: Math.max(...valid.map((p) => p.lng)),
  };
}

export default function CercaliaWebMap({
  origin,
  destination,
  waypoints,
  geometry,
  driverPosition,
  bounds,
  isLoading = false,
  height = 280,
}: Props) {
  const webRef = useRef<WebView>(null);
  const readyRef = useRef(false);

  const initialBounds = useMemo(() => {
    return bounds ?? computeBounds([origin, destination, ...(waypoints ?? [])]);
  }, [bounds, origin, destination, waypoints]);

  const initialCenter = useMemo<GeoPoint>(() => {
    if (initialBounds) {
      return {
        lat: (initialBounds.minLat + initialBounds.maxLat) / 2,
        lng: (initialBounds.minLng + initialBounds.maxLng) / 2,
      };
    }
    return { lat: 40.4168, lng: -3.7038 }; // Madrid como fallback
  }, [initialBounds]);

  const html = useMemo(
    () =>
      buildHtml({
        origin,
        destination,
        initialCenter,
        initialZoom: 6,
      }),
    // Intencionalmente no dependemos de driver/geometry aquí:
    // eso se actualiza via injectJavaScript sin recargar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const inject = (code: string) => {
    if (!readyRef.current || !webRef.current) return;
    webRef.current.injectJavaScript(code + '\ntrue;');
  };

  // Actualiza origen/destino si cambian
  useEffect(() => {
    inject(
      `window.adriaMap && window.adriaMap.setOriginDestination(${JSON.stringify({
        lat: origin.lat,
        lng: origin.lng,
      })}, ${JSON.stringify({ lat: destination.lat, lng: destination.lng })});`,
    );
  }, [origin.lat, origin.lng, destination.lat, destination.lng]);

  // Paradas intermedias
  useEffect(() => {
    inject(
      `window.adriaMap && window.adriaMap.setWaypoints(${JSON.stringify(waypoints ?? [])});`,
    );
  }, [waypoints]);

  // Geometría de la ruta
  useEffect(() => {
    inject(
      `window.adriaMap && window.adriaMap.setRoute(${JSON.stringify(geometry ?? [])});`,
    );
  }, [geometry]);

  // Posición del conductor
  useEffect(() => {
    inject(
      `window.adriaMap && window.adriaMap.setDriver(${JSON.stringify(driverPosition ?? null)});`,
    );
  }, [driverPosition]);

  // Ajustar encuadre cuando hay bounds nuevos
  useEffect(() => {
    if (!initialBounds) return;
    inject(`window.adriaMap && window.adriaMap.fitBounds(${JSON.stringify(initialBounds)});`);
  }, [initialBounds]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'ready') {
        readyRef.current = true;
        // Reenvía el estado actual tras el boot
        inject(`window.adriaMap && window.adriaMap.setWaypoints(${JSON.stringify(waypoints ?? [])});`);
        inject(`window.adriaMap && window.adriaMap.setRoute(${JSON.stringify(geometry ?? [])});`);
        if (driverPosition) {
          inject(`window.adriaMap && window.adriaMap.setDriver(${JSON.stringify(driverPosition)});`);
        }
        if (initialBounds) {
          inject(`window.adriaMap && window.adriaMap.fitBounds(${JSON.stringify(initialBounds)});`);
        }
      }
    } catch {
      // ignore
    }
  };

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.webPlaceholder, { height }]}>
        <MapPin color={Colors.text.tertiary} size={24} />
        <Text style={styles.webPlaceholderText}>Mapa disponible en la app nativa</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { height }]}>
      <WebView
        ref={webRef}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://maps.cercalia.com' }}
        style={styles.map}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        onMessage={onMessage}
        androidLayerType="hardware"
        setSupportMultipleWindows={false}
        scrollEnabled={false}
        overScrollMode="never"
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color={Colors.orange.dark} size="small" />
          </View>
        )}
      />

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
    backgroundColor: Colors.background.beige,
    ...Shadow.md,
  },
  map: { flex: 1, backgroundColor: 'transparent' },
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
  webPlaceholderText: { fontSize: FontSize.sm, color: Colors.text.tertiary },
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
  loadingText: { fontSize: FontSize.sm, color: Colors.text.secondary, fontWeight: FontWeight.medium },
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
  noRouteText: { fontSize: FontSize.xs, color: '#fff', fontWeight: FontWeight.medium },
});
