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
  subscriptionPlan?: 'free' | 'conductor' | 'conductor_pro' | 'empresa';
  subscriptionStatus?: 'active' | 'inactive' | 'trialing' | 'past_due' | 'canceled';
  subscriptionExpiry?: string;
  guidedOnboardingCompleted?: boolean;
  guidedOnboardingStep?: number;
  trialStartDate?: string;
  trialEndDate?: string;
}

export interface AuthState {
  user: User | null;
  profile: Profile | null;
  driver: Driver | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}
