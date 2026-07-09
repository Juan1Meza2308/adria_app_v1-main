import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import * as Application from 'expo-application';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { User, FileText, Bell, Shield, ChevronRight, LogOut, Car, Award, Phone, Mail, Trash2, Moon, Sun, Smartphone, CreditCard } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { useSubscription } from '../../hooks/useSubscription';
import { useUIStore, useActiveTheme, ThemeMode } from '../../store/uiStore';
import AppCard from '../../components/ui/AppCard';
import StatusBadge from '../../components/ui/StatusBadge';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { useAlertStore } from '../../store/alertStore';

interface MenuItemProps {
  icon: React.ReactNode;
  label: string;
  sublabel?: string;
  onPress?: () => void;
  badge?: string;
  badgeVariant?: 'warning' | 'error' | 'info' | 'success';
  isLast?: boolean;
}

function MenuItem({ icon, label, sublabel, onPress, badge, badgeVariant = 'warning', isLast }: MenuItemProps) {
  const badgeColors = {
    warning: { bg: Colors.status.warningBg, text: Colors.status.warning },
    error: { bg: Colors.status.errorBg, text: Colors.status.error },
    info: { bg: Colors.status.infoBg, text: Colors.status.info },
    success: { bg: Colors.status.successBg, text: Colors.status.success },
  };
  const bc = badgeColors[badgeVariant];

  return (
    <TouchableOpacity
      style={[styles.menuItem, !isLast && styles.menuItemBorder]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.menuIcon}>{icon}</View>
      <View style={styles.menuContent}>
        <Text style={styles.menuLabel}>{label}</Text>
        {sublabel && <Text style={styles.menuSublabel}>{sublabel}</Text>}
      </View>
      {badge && (
        <View style={[styles.menuBadge, { backgroundColor: bc.bg }]}>
          <Text style={[styles.menuBadgeText, { color: bc.text }]}>{badge}</Text>
        </View>
      )}
      <ChevronRight color={Colors.text.tertiary} size={18} />
    </TouchableOpacity>
  );
}

function ThemeSection() {
  const { mode, setMode } = useUIStore();
  const active = useActiveTheme();

  const options: Array<{ id: ThemeMode; label: string; icon: React.ReactNode }> = [
    { id: 'light', label: 'Claro', icon: <Sun color={mode === 'light' ? '#fff' : Colors.text.secondary} size={16} /> },
    { id: 'dark', label: 'Oscuro', icon: <Moon color={mode === 'dark' ? '#fff' : Colors.text.secondary} size={16} /> },
    { id: 'system', label: 'Sistema', icon: <Smartphone color={mode === 'system' ? '#fff' : Colors.text.secondary} size={16} /> },
  ];

  return (
    <View style={styles.menuSection}>
      <Text style={styles.sectionTitle}>Apariencia</Text>
      <AppCard padding={0} noBorder>
        <View style={{ padding: Spacing.md, flexDirection: 'row', gap: Spacing.sm }}>
          {options.map((opt) => {
            const selected = mode === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                onPress={() => setMode(opt.id)}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: Spacing.xs,
                  paddingVertical: Spacing.sm,
                  borderRadius: Radius.lg,
                  backgroundColor: selected ? Colors.orange.dark : Colors.background.beige,
                }}
              >
                {opt.icon}
                <Text style={{ color: selected ? '#fff' : Colors.text.secondary, fontSize: FontSize.xs, fontWeight: FontWeight.semibold }}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={{ fontSize: FontSize.xs, color: Colors.text.tertiary, paddingHorizontal: Spacing.md, paddingBottom: Spacing.md }}>
          Tema activo: {active === 'dark' ? 'Oscuro' : 'Claro'}
        </Text>
      </AppCard>
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, driver, signOut, deleteAccount } = useAuthStore();
  const { getUnreadCount } = useAlertStore();
  const { plan, planName, isActive } = useSubscription();

  // Estado del plan para mostrarlo de forma clara en el perfil.
  const isPaidPlan = plan !== 'free';
  const planBadge: { text: string; variant: 'success' | 'warning' | 'info' } =
    !isPaidPlan
      ? { text: 'Gratis', variant: 'info' }
      : isActive
        ? { text: 'Activo', variant: 'success' }
        : { text: 'Inactivo', variant: 'warning' };
  const planSublabel = !isPaidPlan
    ? 'Plan gratuito · toca para ver planes'
    : isActive
      ? 'Plan activo'
      : 'Plan inactivo · revisa tu suscripción';

  const firstName = profile?.fullName?.split(' ')[0] ?? 'C';
  const unreadAlerts = getUnreadCount();

  const adrDaysLeft = driver?.adrCertExpiry
    ? Math.ceil((new Date(driver.adrCertExpiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const capDaysLeft = driver?.capCertExpiry
    ? Math.ceil((new Date(driver.capCertExpiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const [signingOut, setSigningOut] = React.useState(false);
  const handleSignOut = () => {
    if (signingOut) return;
    Alert.alert('Cerrar sesión', '¿Estás seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar sesión',
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          try {
            await signOut();
          } catch (e) {
            console.warn('[profile] signOut error:', e);
          } finally {
            setSigningOut(false);
            router.replace('/(auth)/onboarding');
          }
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Eliminar cuenta',
      'Esta acción es permanente. Se borrarán todos tus datos, documentos y certificaciones. ¿Deseas continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar cuenta',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Confirmar eliminación',
              'Se eliminará tu cuenta de forma irreversible. ¿Estás completamente seguro?',
              [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Sí, eliminar',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await deleteAccount();
                      router.replace('/(auth)/onboarding');
                    } catch (e: any) {
                      const isReauthNeeded =
                        e?.code === 'auth/requires-recent-login';
                      Alert.alert(
                        'Error',
                        isReauthNeeded
                          ? 'Por seguridad, cierra sesión, vuelve a entrar y repite el proceso.'
                          : 'No se pudo eliminar la cuenta. Inténtalo de nuevo.',
                      );
                    }
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.headerSafe}>
        <Text style={styles.screenTitle}>Mi perfil</Text>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <AppCard style={styles.profileCard} noBorder>
          <View style={styles.profileHeader}>
            <View style={styles.avatarBlock}>
              <Text style={styles.avatarText}>{firstName.charAt(0)}</Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{profile?.fullName}</Text>
              <View style={styles.companyRow}>
                <StatusBadge
                  status="active"
                  type="custom"
                  customColors={{ bg: Colors.status.successBg, text: Colors.status.success, border: Colors.status.successBorder, label: 'Activo' }}
                />
                {driver?.companyId && (
                  <Text style={styles.companyText}>Conductor empresa</Text>
                )}
                {!driver?.companyId && (
                  <Text style={styles.companyText}>Autónomo</Text>
                )}
              </View>
            </View>
          </View>

          <View style={styles.contactRow}>
            <View style={styles.contactItem}>
              <Mail color={Colors.text.tertiary} size={14} />
              <Text style={styles.contactText} numberOfLines={1}>{user?.email ?? '—'}</Text>
            </View>
            <View style={styles.contactItem}>
              <Phone color={Colors.text.tertiary} size={14} />
              <Text style={styles.contactText}>{profile?.phone ?? '—'}</Text>
            </View>
          </View>
        </AppCard>

        <View style={styles.certsBlock}>
          <Text style={styles.sectionTitle}>Certificaciones</Text>
          <View style={styles.certsGrid}>
            <View style={[styles.certCard, adrDaysLeft !== null && adrDaysLeft < 60 && styles.certCardWarn]}>
              <Award color={adrDaysLeft !== null && adrDaysLeft < 60 ? Colors.status.warning : Colors.orange.dark} size={20} />
              <Text style={styles.certLabel}>Cert. ADR</Text>
              <Text style={styles.certValue}>{driver?.adrCertNumber ?? '—'}</Text>
              {adrDaysLeft !== null && (
                <Text style={[styles.certExpiry, adrDaysLeft < 60 && { color: Colors.status.warning }]}>
                  {adrDaysLeft < 0 ? 'Vencido' : `${adrDaysLeft}d restantes`}
                </Text>
              )}
            </View>

            <View style={[styles.certCard, capDaysLeft !== null && capDaysLeft < 30 && styles.certCardError]}>
              <Shield color={capDaysLeft !== null && capDaysLeft < 30 ? Colors.status.error : Colors.status.info} size={20} />
              <Text style={styles.certLabel}>CAP</Text>
              <Text style={styles.certValue}>{driver?.capCertNumber ?? '—'}</Text>
              {capDaysLeft !== null && (
                <Text style={[styles.certExpiry, capDaysLeft < 30 && { color: Colors.status.error }]}>
                  {capDaysLeft < 0 ? 'Vencido' : `${capDaysLeft}d restantes`}
                </Text>
              )}
            </View>

            <View style={styles.certCard}>
              <Car color={Colors.status.success} size={20} />
              <Text style={styles.certLabel}>Licencia</Text>
              <Text style={styles.certValue}>{driver?.licenseNumber ?? '—'}</Text>
              {driver?.licenseExpiry && (
                <Text style={styles.certExpiry}>
                  {new Date(driver.licenseExpiry).toLocaleDateString('es-ES', { month: 'short', year: 'numeric' })}
                </Text>
              )}
            </View>
          </View>
        </View>

        <View style={styles.menuSection}>
          <Text style={styles.sectionTitle}>Expediente</Text>
          <AppCard padding={0} noBorder>
            <MenuItem
              icon={<FileText color={Colors.orange.dark} size={18} />}
              label="Mis documentos"
              sublabel="Licencia, ADR, CAP, seguro..."
              onPress={() => router.push('/profile/documents' as any)}
              isLast
            />
          </AppCard>
        </View>

        <View style={styles.menuSection}>
          <Text style={styles.sectionTitle}>Suscripción</Text>
          <AppCard padding={0} noBorder>
            <MenuItem
              icon={<CreditCard color={Colors.orange.dark} size={18} />}
              label={planName}
              sublabel={planSublabel}
              badge={planBadge.text}
              badgeVariant={planBadge.variant}
              onPress={() => router.push('/profile/subscription' as any)}
              isLast
            />
          </AppCard>
        </View>

        <View style={styles.menuSection}>
          <Text style={styles.sectionTitle}>Cuenta</Text>
          <AppCard padding={0} noBorder>
            <MenuItem
              icon={<LogOut color={Colors.status.error} size={18} />}
              label="Cerrar sesión"
              onPress={handleSignOut}
            />
            <MenuItem
              icon={<Trash2 color={Colors.status.error} size={18} />}
              label="Eliminar cuenta"
              sublabel="Borra todos tus datos permanentemente"
              onPress={handleDeleteAccount}
              isLast
            />
          </AppCard>
        </View>

        <ThemeSection />

        <View style={styles.versionBlock}>
          <Text style={styles.versionText}>ADRIA Driver · v{Application.nativeApplicationVersion}</Text>
          <Text style={styles.versionSub}>Plataforma ADR profesional</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background.cream,
  },
  headerSafe: {
    backgroundColor: Colors.background.cream,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
    ...Shadow.sm,
  },
  screenTitle: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    paddingTop: Spacing.sm,
  },
  scrollContent: {
    padding: Spacing.base,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.xl,
  },
  profileCard: {
    gap: Spacing.md,
  },
  profileHeader: {
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'center',
  },
  avatarBlock: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: Colors.orange.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
  },
  profileInfo: {
    flex: 1,
    gap: Spacing.xs,
  },
  profileName: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  companyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  companyText: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
  },
  contactRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  contactText: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    flex: 1,
  },
  certsBlock: {
    gap: Spacing.md,
  },
  sectionTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  certsGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  certCard: {
    flex: 1,
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: 3,
    borderWidth: 1,
    borderColor: Colors.border.light,
    ...Shadow.sm,
  },
  certCardWarn: {
    borderColor: Colors.status.warningBorder,
    backgroundColor: Colors.status.warningBg,
  },
  certCardError: {
    borderColor: Colors.status.errorBorder,
    backgroundColor: Colors.status.errorBg,
  },
  certLabel: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    fontWeight: FontWeight.medium,
    marginTop: 4,
  },
  certValue: {
    fontSize: FontSize.xs,
    color: Colors.text.primary,
    fontWeight: FontWeight.semibold,
  },
  certExpiry: {
    fontSize: 10,
    color: Colors.text.tertiary,
  },
  menuSection: {
    gap: Spacing.md,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.base,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.background.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuContent: {
    flex: 1,
    gap: 2,
  },
  menuLabel: {
    fontSize: FontSize.base,
    color: Colors.text.primary,
    fontWeight: FontWeight.medium,
  },
  menuSublabel: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
  },
  menuBadge: {
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  menuBadgeText: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  versionBlock: {
    alignItems: 'center',
    gap: 3,
    paddingTop: Spacing.md,
  },
  versionText: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    fontWeight: FontWeight.medium,
  },
  versionSub: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
  },
});
