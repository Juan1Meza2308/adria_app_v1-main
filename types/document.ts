export type DocumentStatus = 'draft' | 'pending' | 'signed' | 'dispatched' | 'completed' | 'cancelled';

export type TransportMode = 'road' | 'maritime' | 'air';

export type DeclarantStatus = 'shipper' | 'consignee' | 'loader' | 'forwarder' | 'carrier';

export interface BusinessEntity {
  id?: string;
  name: string;
  address: string;
  city: string;
  country: string;
  postalCode?: string;
  contactName?: string;
  contactPhone?: string;
  taxId?: string;
  lat?: number;
  lng?: number;
}

export interface DangerousGood {
  id: string;
  unNumber: string;
  name: string;
  classDivision: string;
  packingGroup?: string;
  quantity: number;
  unit: string;
  numberOfPackages?: number;
  packagingType?: string;
  netWeight?: number;
  grossWeight?: number;
  weight?: number;
  flashPoint?: number;
  segregationGroup?: string;
  emsCode?: string;
  // Clasificación ADR adicional (REQ-1/2): contaminante del mar y cantidad limitada
  isMarinePollutant?: boolean;
  isLimitedQuantity?: boolean;
  limitedQuantity?: string;
  validationStatus?: 'pending' | 'valid' | 'invalid';
  validationNotes?: string;
}

export interface TransportDocument {
  id: string;
  documentNumber: string;
  customDocumentNumber?: string;
  status: DocumentStatus;

  transportMode: TransportMode;

  expeditor: BusinessEntity;
  recipient: BusinessEntity;

  loader?: BusinessEntity;
  carrier?: BusinessEntity;

  declarantName?: string;
  declarantStatus?: DeclarantStatus;
  declarationPlace?: string;

  driverId: string;
  driverName?: string;
  driverPhone?: string;
  companyId?: string;

  vehicleId?: string;
  vehiclePlate?: string;
  trailerPlate?: string;

  tunnelCode?: string;

  originLat?: number;
  originLng?: number;
  destinationLat?: number;
  destinationLng?: number;

  vesselName?: string;
  portOfDeparture?: string;
  portOfDischarge?: string;

  airWaybillNumber?: string;
  departureAirport?: string;
  destinationAirport?: string;
  cargoOnlyAircraft?: boolean;

  containerId?: string;
  sealNumber?: string;
  containerType?: string;

  transportDate: string;
  dangerousGoods: DangerousGood[];

  signatureHash?: string;
  signatureImageUrl?: string;
  signedByUid?: string;
  qrCodeData?: string;
  signedAt?: string;

  /** Canónico: URLs de todas las páginas del documento ADR (p. ej. 1ª y 2ª hoja). */
  documentPhotoUrls?: string[];
  /** Canónico: paths en Storage correspondientes a documentPhotoUrls. */
  documentPhotoPaths?: string[];
  /** Legacy: primer URL de la galería. Mantener por compatibilidad con docs antiguos. */
  documentPhotoUrl?: string;
  /** Legacy: primer path. */
  documentPhotoPath?: string;
  aiExtractionConfidence?: number;

  createdBy?: string;
  createdAt: string;
  updatedAt: string;
  notes?: string;
  /** ID de la ruta planificada generada al despachar este documento. */
  routeId?: string;
}
