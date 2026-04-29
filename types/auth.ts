export type AccountStatus = 'pending' | 'active' | 'suspended' | 'rejected';
export type UserRole = 'driver' | 'company' | 'admin';
export type AutonomoType = 'autonomo_individual' | 'autonomo_societario' | 'trabajador_empresa';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface Profile {
  id: string;
  userId: string;
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  accountStatus: AccountStatus;
  companyId?: string;
  /** Roles del usuario en la plataforma. Puede contener 'driver', 'admin', 'company'. */
  roles: UserRole[];
}

export interface Driver {
  id: string;
  userId: string;
  licenseNumber?: string;
  licenseExpiry?: string;
  adrCertNumber?: string;
  adrCertExpiry?: string;
  capCertNumber?: string;
  capCertExpiry?: string;
  companyId?: string;
  isAutonomo: boolean;
  autonomoType?: AutonomoType;
  stripeCustomerId?: string;
  subscriptionPlan?: string;
  subscriptionStatus?: 'active' | 'inactive' | 'trialing' | 'past_due';
  /** El webhook de Stripe activa este flag al cancelar. El usuario mantiene acceso hasta subscriptionEnd. */
  cancelAtPeriodEnd?: boolean;
  /** Fecha ISO en que termina el acceso al plan (cuando cancelAtPeriodEnd = true). */
  subscriptionEnd?: string;
}

export interface AuthState {
  user: User | null;
  profile: Profile | null;
  driver: Driver | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}
