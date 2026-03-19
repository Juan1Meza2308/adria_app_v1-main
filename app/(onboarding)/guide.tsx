import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  TouchableOpacity,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ShieldCheck,
  BookOpen,
  Truck,
  Route,
  Phone,
  CheckSquare,
  Square,
  ChevronRight,
  ChevronLeft,
  Download,
  X,
  Flame,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import AppButton from '../../components/ui/AppButton';
import { useAuthStore } from '../../store/authStore';
import { db } from '../../lib/firebase';
import { doc, updateDoc } from '@react-native-firebase/firestore';

const { width } = Dimensions.get('window');

// ─── Slide 1: Bienvenida ────────────────────────────────────────────────────

function SlideWelcome() {
  return (
    <View style={styles.slide}>
      <View style={styles.iconBubble}>
        <ShieldCheck color={Colors.orange.dark} size={64} strokeWidth={1.5} />
      </View>
      <Text style={styles.slideTitle}>Bienvenido a ADRIA</Text>
      <Text style={styles.slideSubtitle}>Tu copiloto digital ADR</Text>
      <Text style={styles.slideBody}>
        ADRIA es la herramienta que te acompaña en cada servicio: calcula tus rutas ADR,
        guarda tus cartas de porte y te mantiene preparado ante cualquier control.
        {'\n\n'}
        Vamos a prepararte en <Text style={styles.bold}>5 minutos</Text>.
      </Text>
    </View>
  );
}

// ─── Slide 2: Cabina ─────────────────────────────────────────────────────────

interface CheckItem {
  label: string;
  pdfUrl?: string;
}

function SlideCabin() {
  const [checked, setChecked] = useState<boolean[]>([false, false, false]);

  const items: CheckItem[] = [
    { label: 'Instrucciones escritas ADR 2025', pdfUrl: 'https://www.unece.org/fileadmin/DAM/trans/danger/publi/adr/adr2025/ADR_2025_e_WEB.pdf' },
    { label: 'Manual del conductor ADRIA', pdfUrl: undefined },
    { label: 'Teléfonos de contacto (ADR/Emergencias + Soporte ADRIA)', pdfUrl: undefined },
  ];

  const toggle = (i: number) => setChecked(prev => { const n = [...prev]; n[i] = !n[i]; return n; });

  const handlePdf = async (url?: string) => {
    if (!url) { Alert.alert('PDF no disponible', 'Estará disponible próximamente.'); return; }
    await Linking.openURL(url);
  };

  return (
    <View style={styles.slide}>
      <View style={styles.iconBubble}>
        <BookOpen color={Colors.orange.dark} size={64} strokeWidth={1.5} />
      </View>
      <Text style={styles.slideTitle}>Esto debe ir siempre en la cabina</Text>
      <Text style={styles.slideBody}>Antes de salir a ruta, asegúrate de tener estos documentos accesibles.</Text>

      <View style={styles.checklist}>
        {items.map((item, i) => (
          <View key={i} style={styles.checkRow}>
            <TouchableOpacity onPress={() => toggle(i)} style={{ marginRight: Spacing.sm }}>
              {checked[i]
                ? <CheckSquare color={Colors.status.success} size={22} />
                : <Square color={Colors.text.tertiary} size={22} />}
            </TouchableOpacity>
            <Text style={[styles.checkLabel, checked[i] && styles.checkLabelChecked]}>{item.label}</Text>
            {item.pdfUrl !== undefined && (
              <TouchableOpacity onPress={() => handlePdf(item.pdfUrl)} style={styles.pdfBtn}>
                <Download color={Colors.orange.dark} size={16} />
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>

      <View style={styles.infoBox}>
        <Text style={styles.infoText}>
          ℹ️  Las instrucciones escritas las puedes también recoger en la oficina TIR de la delegación de transporte de tu provincia.
        </Text>
      </View>
    </View>
  );
}

// ─── Slide 3: Equipación ──────────────────────────────────────────────────────

function SlideEquipment() {
  const [paneles, setPaneles] = useState(false);
  const [ext1, setExt1] = useState(false);
  const [ext2, setExt2] = useState(false);
  const [equip, setEquip] = useState(false);

  const CheckRow = ({ label, value, onToggle }: { label: string; value: boolean; onToggle: () => void }) => (
    <TouchableOpacity style={styles.checkRow} onPress={onToggle}>
      {value ? <CheckSquare color={Colors.status.success} size={22} /> : <Square color={Colors.text.tertiary} size={22} />}
      <Text style={[styles.checkLabel, value && styles.checkLabelChecked]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.slide}>
      <View style={styles.iconBubble}>
        <Truck color={Colors.orange.dark} size={64} strokeWidth={1.5} />
      </View>
      <Text style={styles.slideTitle}>Comprueba tu vehículo y equipación</Text>

      <View style={styles.equipBlock}>
        <Text style={styles.equipBlockTitle}>🟠 Paneles ADR</Text>
        <CheckRow label="Llevo 2 paneles ADR 30×40 cm reflectantes y las etiquetas del contenedor" value={paneles} onToggle={() => setPaneles(v => !v)} />
      </View>

      <View style={styles.equipBlock}>
        <Text style={styles.equipBlockTitle}>🔥 Extintores</Text>
        <CheckRow label="2 extintores × 6 kg (vehículo)" value={ext1} onToggle={() => setExt1(v => !v)} />
        <CheckRow label="1 extintor × 2 kg (cabina)" value={ext2} onToggle={() => setExt2(v => !v)} />
      </View>

      <View style={styles.equipBlock}>
        <Text style={styles.equipBlockTitle}>🎒 Equipación ADR</Text>
        <CheckRow label="Dispongo de la equipación según la clase transportada" value={equip} onToggle={() => setEquip(v => !v)} />
      </View>

      <TouchableOpacity
        style={styles.missingBtn}
        onPress={() => Linking.openURL('https://www.materialadr.es')}
      >
        <Flame color={Colors.status.error} size={16} />
        <Text style={styles.missingBtnText}>Me falta material → Tienda ADR</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Slide 4: Trabajo Diario ──────────────────────────────────────────────────

function SlideDailyWork({ onGoToRoutes }: { onGoToRoutes: () => void }) {
  const steps = [
    { num: '1', icon: <Route color={Colors.orange.dark} size={28} />, title: 'Calcula tus RUTAS', desc: 'Usa el módulo de rutas ADR para planificar trayectos seguros y conformes.' },
    { num: '2', icon: <BookOpen color={Colors.status.info} size={28} />, title: 'Guarda la carta de porte', desc: 'Crea o digitaliza tu ADR. Adjunta documentos si es necesario.' },
    { num: '3', icon: <ShieldCheck color={Colors.status.success} size={28} />, title: 'Ten todo listo en un control', desc: 'ADRIA es tu archivo y respaldo. Todo queda guardado y accesible.' },
  ];

  return (
    <View style={styles.slide}>
      <View style={styles.iconBubble}>
        <Route color={Colors.orange.dark} size={64} strokeWidth={1.5} />
      </View>
      <Text style={styles.slideTitle}>Qué tienes que hacer en cada servicio</Text>

      <View style={{ gap: Spacing.md, width: '100%' }}>
        {steps.map(step => (
          <View key={step.num} style={styles.stepCard}>
            <View style={styles.stepNum}><Text style={styles.stepNumText}>{step.num}</Text></View>
            <View style={styles.stepIcon}>{step.icon}</View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stepTitle}>{step.title}</Text>
              <Text style={styles.stepDesc}>{step.desc}</Text>
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.keyMessage}>
        💾  <Text style={styles.bold}>ADRIA es tu archivo y respaldo. Todo queda guardado.</Text>
      </Text>

      <TouchableOpacity style={styles.routesBtn} onPress={onGoToRoutes}>
        <Route color="#fff" size={18} />
        <Text style={styles.routesBtnText}>CALCULAR MI RUTA AHORA</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Slide 5: Ayuda y Cierre ──────────────────────────────────────────────────

function SlideHelp() {
  const contacts = [
    { label: 'Dudas ADR', phone: '653 752 951' },
    { label: 'Problemas con ADRIA', phone: '615 182 601' },
  ];

  return (
    <View style={styles.slide}>
      <View style={styles.iconBubble}>
        <Phone color={Colors.orange.dark} size={64} strokeWidth={1.5} />
      </View>
      <Text style={styles.slideTitle}>Si tienes dudas</Text>
      <Text style={styles.slideBody}>Estamos aquí para ayudarte.</Text>

      <View style={{ gap: Spacing.sm, width: '100%' }}>
        {contacts.map(c => (
          <TouchableOpacity
            key={c.phone}
            style={styles.contactCard}
            onPress={() => Linking.openURL(`tel:${c.phone.replace(/\s/g, '')}`)}
          >
            <Phone color={Colors.orange.dark} size={20} />
            <View style={{ flex: 1, marginLeft: Spacing.md }}>
              <Text style={styles.contactLabel}>{c.label}</Text>
              <Text style={styles.contactPhone}>{c.phone}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.infoBox}>
        <Text style={styles.infoText}>
          Antes de llamar, revisa los pasos del onboarding. La mayoría de dudas se resuelven aquí.
        </Text>
      </View>
    </View>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const TOTAL_STEPS = 5;

export default function GuidedOnboardingScreen() {
  const router = useRouter();
  const { driver, user } = useAuthStore();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const handleSkip = async () => {
    await saveProgress(true);
    router.replace('/(tabs)' as any);
  };

  const handleNext = () => {
    if (step < TOTAL_STEPS - 1) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 0) setStep(step - 1);
  };

  const handleFinish = async () => {
    setSaving(true);
    await saveProgress(true);
    router.replace('/(onboarding)/plans' as any);
  };

  const handleGoToRoutes = async () => {
    await saveProgress(false);
    router.replace('/(tabs)/routes' as any);
  };

  const saveProgress = async (completed: boolean) => {
    if (!driver?.userId && !user?.id) return;
    try {
      const driverId = driver?.id;
      if (!driverId) return;
      await updateDoc(doc(db, 'drivers', driverId), {
        guidedOnboardingCompleted: completed,
        guidedOnboardingStep: step,
      });
    } catch (e) {
      console.warn('Could not save onboarding progress', e);
    }
  };

  const slides = [
    <SlideWelcome key={0} />,
    <SlideCabin key={1} />,
    <SlideEquipment key={2} />,
    <SlideDailyWork key={3} onGoToRoutes={handleGoToRoutes} />,
    <SlideHelp key={4} />,
  ];

  const isLast = step === TOTAL_STEPS - 1;

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.topBar}>
        <View style={styles.topBarRow}>
          {step > 0 ? (
            <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
              <ChevronLeft color={Colors.text.primary} size={24} />
            </TouchableOpacity>
          ) : <View style={{ width: 40 }} />}

          <Text style={styles.stepLabel}>Paso {step + 1} de {TOTAL_STEPS}</Text>

          <TouchableOpacity onPress={handleSkip} style={styles.skipBtn}>
            <X color={Colors.text.tertiary} size={22} />
          </TouchableOpacity>
        </View>

        {/* Progress bar */}
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${((step + 1) / TOTAL_STEPS) * 100}%` }]} />
        </View>
      </SafeAreaView>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {slides[step]}
      </ScrollView>

      <View style={styles.footer}>
        <AppButton
          label={isLast ? 'Finalizar onboarding →' : 'Siguiente'}
          onPress={isLast ? handleFinish : handleNext}
          isLoading={saving}
          fullWidth
          size="lg"
          icon={!isLast ? <ChevronRight color="#fff" size={20} /> : undefined}
        />
        {step === 0 && (
          <TouchableOpacity onPress={handleSkip} style={styles.skipTextBtn}>
            <Text style={styles.skipTextLabel}>Omitir (puedes hacerlo más tarde)</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  topBar: {
    backgroundColor: Colors.background.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  backBtn: { padding: 4 },
  skipBtn: { padding: 4 },
  stepLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.medium, color: Colors.text.secondary },
  progressTrack: { height: 4, backgroundColor: Colors.border.light, borderRadius: 2 },
  progressFill: { height: 4, backgroundColor: Colors.orange.dark, borderRadius: 2 },
  scrollContent: { padding: Spacing.xl, paddingBottom: Spacing['4xl'] },
  slide: { alignItems: 'center', gap: Spacing.lg },
  iconBubble: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: Colors.background.peach,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(230, 81, 0, 0.12)',
    marginBottom: Spacing.sm,
  },
  slideTitle: { fontSize: FontSize['2xl'], fontWeight: FontWeight.bold, color: Colors.text.primary, textAlign: 'center' },
  slideSubtitle: { fontSize: FontSize.lg, color: Colors.orange.dark, fontWeight: FontWeight.semibold, textAlign: 'center', marginTop: -Spacing.sm },
  slideBody: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 24 },
  bold: { fontWeight: FontWeight.bold, color: Colors.text.primary },
  checklist: { width: '100%', gap: Spacing.sm },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background.white,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  checkLabel: { flex: 1, fontSize: FontSize.sm, color: Colors.text.secondary, lineHeight: 20 },
  checkLabelChecked: { color: Colors.text.primary, textDecorationLine: 'line-through' },
  pdfBtn: { padding: 4 },
  infoBox: {
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border.light,
    width: '100%',
  },
  infoText: { fontSize: FontSize.sm, color: Colors.text.secondary, lineHeight: 20 },
  equipBlock: { width: '100%', gap: Spacing.xs },
  equipBlockTitle: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: 4 },
  missingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.status.error,
    alignSelf: 'center',
    marginTop: Spacing.sm,
  },
  missingBtnText: { fontSize: FontSize.sm, color: Colors.status.error, fontWeight: FontWeight.medium },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.background.white,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.border.light,
    gap: Spacing.sm,
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.orange.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { color: '#fff', fontSize: FontSize.sm, fontWeight: FontWeight.bold },
  stepIcon: { width: 40, alignItems: 'center', paddingTop: 2 },
  stepTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: 2 },
  stepDesc: { fontSize: FontSize.sm, color: Colors.text.secondary, lineHeight: 18 },
  keyMessage: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  routesBtn: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
    backgroundColor: Colors.orange.dark,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.xl,
  },
  routesBtnText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.sm, letterSpacing: 0.5 },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.white,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.border.light,
    width: '100%',
  },
  contactLabel: { fontSize: FontSize.sm, color: Colors.text.secondary },
  contactPhone: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.orange.dark },
  footer: {
    padding: Spacing.xl,
    backgroundColor: Colors.background.white,
    borderTopWidth: 1,
    borderTopColor: Colors.border.light,
    gap: Spacing.sm,
  },
  skipTextBtn: { alignItems: 'center', paddingVertical: Spacing.xs },
  skipTextLabel: { fontSize: FontSize.sm, color: Colors.text.tertiary, textDecorationLine: 'underline' },
});
