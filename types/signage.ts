export type SignagePosition = 'front' | 'rear' | 'left_side' | 'right_side';
export type VehicleType = 'cisterna' | 'carga_general';
export type ValidationResult = 'passed' | 'warning' | 'failed';

export interface SignageIssue {
  position: SignagePosition;
  description: string;
  severity: 'critical' | 'major' | 'minor';
}

export interface PositionAnalysis {
  position: SignagePosition;
  detected: boolean;
  compliant: boolean;
  issues: string[];
}

export interface GeminiSignageResponse {
  score: number;
  result: ValidationResult;
  vehicle_type: VehicleType;
  positions_analyzed: PositionAnalysis[];
  issues: SignageIssue[];
  summary: string;
  adr_class_detected?: string;
  un_number_detected?: string;
}

export interface SignageValidation {
  id: string;
  route_id: string;
  driver_id: string;
  position: SignagePosition;
  image_base64?: string;
  score: number;
  result: ValidationResult;
  vehicle_type: VehicleType;
  positions_analyzed: PositionAnalysis[];
  issues: SignageIssue[];
  summary: string;
  adr_class_detected?: string;
  un_number_detected?: string;
  created_at: string;
}
