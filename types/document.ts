export type DocumentStatus = 'draft' | 'pending' | 'signed' | 'dispatched' | 'completed' | 'cancelled';

export interface BusinessEntity {
  id?: string;
  name: string;
  address: string;
  city: string;
  country: string;
  contactName?: string;
  contactPhone?: string;
  taxId?: string;
}

export interface DangerousGood {
  id: string;
  unNumber: string;
  name: string;
  class: string;
  packingGroup?: string;
  quantity: number;
  unit: string;
  weight?: number;
  flashPoint?: number;
}

export interface TransportDocument {
  id: string;
  documentNumber: string;
  status: DocumentStatus;
  expeditor: BusinessEntity;
  recipient: BusinessEntity;
  driverId: string;
  driverName?: string;
  companyId?: string;
  vehicleId?: string;
  vehiclePlate?: string;
  transportDate: string;
  dangerousGoods: DangerousGood[];
  signatureHash?: string;
  qrCodeData?: string;
  signedAt?: string;
  createdAt: string;
  updatedAt: string;
  notes?: string;
}
