import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Platform,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Camera, MapPin, Bell, ShieldCheck, ChevronRight } from 'lucide-react-native';
import * as Location from 'expo-location';
import { useCameraPermissions } from 'expo-camera';
import * as Notifications from 'expo-notifications';
import AppButton from '../../components/ui/AppButton';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    title: 'Bienvenido a ADRIA',
    description: 'La herramienta definitiva para conductores profesionales de transporte de mercancías peligrosas.',
    icon: <ShieldCheck color={Colors.orange.dark} size={80} strokeWidth={1.5} />,
  },
  {
    id: '2',
    title: 'Acceso a Cámara',
    description: 'Necesitamos acceso a tu cámara para digitalizar documentos físicos y validar elementos de señalización del vehículo con Inteligencia Artificial.',
    action: 'Cámara',
    icon: <Camera color={Colors.orange.dark} size={80} strokeWidth={1.5} />,
  },
  {
    id: '3',
    title: 'Rastreo GPS en tiempo real',
    description: 'Requerimos acceso a tu ubicación en primer y segundo plano para el rastreo de rutas y emisión de alertas de desvío.',
    action: 'Ubicación',
    icon: <MapPin color={Colors.orange.dark} size={80} strokeWidth={1.5} />,
  },
  {
    id: '4',
    title: 'Avisos y Alertas',
    description: 'Activa las notificaciones para estar al tanto de próximos vencimientos de permisos ADR, asignaciones de nuevas rutas y alertas de seguridad.',
    action: 'Notificaciones',
    icon: <Bell color={Colors.orange.dark} size={80} strokeWidth={1.5} />,
  },
];

export default function OnboardingGuideScreen() {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const [camPermission, requestCamPermission] = useCameraPermissions();

  const handleNext = async () => {
    if (currentIndex === SLIDES.length - 1) {
      // Done with onboarding
      router.replace('/(auth)/login');
      return;
    }

    // Handle permissions per slide if needed
    if (currentIndex === 1) {
      if (!camPermission?.granted) await requestCamPermission();
    } else if (currentIndex === 2) {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        await Location.requestBackgroundPermissionsAsync();
      }
    } else if (currentIndex === 3) {
      await Notifications.requestPermissionsAsync();
    }

    flatListRef.current?.scrollToIndex({
      index: currentIndex + 1,
      animated: true,
    });
  };

  const handleSkip = () => {
    router.replace('/(auth)/login');
  };

  const onScroll = (e: any) => {
    const x = e.nativeEvent.contentOffset.x;
    const index = Math.round(x / width);
    setCurrentIndex(index);
  };

  const renderItem = ({ item }: { item: typeof SLIDES[0] }) => (
    <View style={[styles.slide, { width }]}>
      <View style={styles.iconContainer}>{item.icon}</View>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.description}>{item.description}</Text>
    </View>
  );

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleSkip}>
            <Text style={styles.skipBtn}>Omitir</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          ref={flatListRef}
          data={SLIDES}
          renderItem={renderItem}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          bounces={false}
          onScroll={onScroll}
          keyExtractor={(item) => item.id}
          scrollEventThrottle={16}
        />

        <View style={styles.footer}>
          <View style={styles.pagination}>
            {SLIDES.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  currentIndex === i ? styles.dotActive : styles.dotInactive,
                ]}
              />
            ))}
          </View>

          <AppButton
            label={currentIndex === SLIDES.length - 1 ? 'Empezar a usar' : 'Siguiente'}
            onPress={handleNext}
            fullWidth
            size="lg"
            icon={currentIndex === SLIDES.length - 1 ? null : <ChevronRight color="#fff" size={20} />}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background.cream,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
  },
  skipBtn: {
    fontSize: FontSize.base,
    color: Colors.text.tertiary,
    fontWeight: FontWeight.medium,
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing['2xl'],
  },
  iconContainer: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: Colors.background.peach,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing['3xl'],
    borderWidth: 2,
    borderColor: 'rgba(230, 81, 0, 0.1)',
  },
  title: {
    fontSize: FontSize['3xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  description: {
    fontSize: FontSize.lg,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 28,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing['3xl'],
    paddingTop: Spacing.lg,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 24,
    backgroundColor: Colors.orange.dark,
  },
  dotInactive: {
    width: 8,
    backgroundColor: Colors.border.default,
  },
});
