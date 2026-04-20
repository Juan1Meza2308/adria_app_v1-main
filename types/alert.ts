export type AlertPriority = 'critical' | 'high' | 'medium' | 'warning' | 'low';
export type AlertType =
  | 'adr_expiry'
  | 'cap_expiry'
  | 'license_expiry'
  | 'document_assigned'
  | 'route_assigned'
  | 'route_deviation'
  | 'signage_warning'
  | 'subscription_expiry'
  | 'system';

export interface Alert {
  id: string;
  driverId: string;
  type: AlertType;
  priority: AlertPriority;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  relatedDocId?: string;
  relatedRouteId?: string;
}
