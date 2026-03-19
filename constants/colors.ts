export const Colors = {
  orange: {
    dark: '#E87730',
    base: '#FF9147',
    light: '#FFB488',
    lighter: '#FFCFA8',
  },
  background: {
    cream: '#FFF7EE',
    peach: '#FFEEDC',
    beige: '#F6E7D4',
    white: '#FFFFFF',
    input: '#FAFAFA',
  },
  text: {
    primary: '#1A1A1A',
    secondary: '#6B7280',
    tertiary: '#9CA3AF',
    inverse: '#FFFFFF',
    orange: '#E87730',
  },
  status: {
    success: '#16A34A',
    successBg: '#DCFCE7',
    successBorder: '#86EFAC',
    warning: '#D97706',
    warningBg: '#FEF3C7',
    warningBorder: '#FCD34D',
    error: '#DC2626',
    errorBg: '#FEE2E2',
    errorBorder: '#FCA5A5',
    info: '#2563EB',
    infoBg: '#DBEAFE',
    infoBorder: '#93C5FD',
    neutral: '#6B7280',
    neutralBg: '#F3F4F6',
    neutralBorder: '#D1D5DB',
  },
  border: {
    light: '#F0E8DE',
    default: '#E5D5C5',
    focus: '#FF9147',
  },
  shadow: {
    color: '#000000',
  },
  ui: {
    cardBg: '#FFFFFF',
    tabBar: '#FFFFFF',
    tabBarBorder: '#F0E8DE',
    headerBg: '#FFFFFF',
    divider: '#F0E8DE',
  },
};

export const DocumentStatusColors = {
  draft: { bg: Colors.status.neutralBg, text: Colors.status.neutral, border: Colors.status.neutralBorder, label: 'Borrador' },
  pending: { bg: Colors.status.warningBg, text: Colors.status.warning, border: Colors.status.warningBorder, label: 'Pendiente' },
  signed: { bg: Colors.status.infoBg, text: Colors.status.info, border: Colors.status.infoBorder, label: 'Firmado' },
  dispatched: { bg: '#EDE9FE', text: '#7C3AED', border: '#C4B5FD', label: 'Enviado' },
  completed: { bg: Colors.status.successBg, text: Colors.status.success, border: Colors.status.successBorder, label: 'Completado' },
  cancelled: { bg: Colors.status.errorBg, text: Colors.status.error, border: Colors.status.errorBorder, label: 'Cancelado' },
};

export const RouteStatusColors = {
  planned: { bg: Colors.status.infoBg, text: Colors.status.info, border: Colors.status.infoBorder, label: 'Planificada' },
  active: { bg: Colors.status.warningBg, text: Colors.status.warning, border: Colors.status.warningBorder, label: 'En curso' },
  completed: { bg: Colors.status.successBg, text: Colors.status.success, border: Colors.status.successBorder, label: 'Completada' },
  cancelled: { bg: Colors.status.errorBg, text: Colors.status.error, border: Colors.status.errorBorder, label: 'Cancelada' },
};
