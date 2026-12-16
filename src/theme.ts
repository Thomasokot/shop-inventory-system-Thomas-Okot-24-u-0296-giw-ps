import { Platform } from 'react-native';

export const theme = {
  color: {
    ink: '#17352D',
    muted: '#667A72',
    canvas: '#F5F8F6',
    surface: '#FFFFFF',
    border: '#E2EAE5',
    primary: '#16745A',
    primaryDark: '#123F35',
    accent: '#DDF0C6',
    accentSoft: '#EBF5E3',
    warning: '#9B650B',
    warningSurface: '#FFF5DF',
    danger: '#B34444',
    dangerSurface: '#FFF1EF',
    info: '#266A88',
    infoSurface: '#ECF5FB',
  },
  radius: {
    small: 9,
    medium: 13,
    large: 18,
  },
  shadow: Platform.select({
    web: { boxShadow: '0px 8px 24px rgba(23, 53, 45, 0.055)' },
    default: {
      shadowColor: '#17352D',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.055,
      shadowRadius: 14,
      elevation: 2,
    },
  }),
};

export function formatMoney(value: unknown): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 'UGX --';
  return `UGX ${new Intl.NumberFormat('en-UG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export function formatQuantity(value: unknown, unit: string): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return `-- ${unit}`;
  return `${new Intl.NumberFormat('en-UG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(amount)} ${unit}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-UG', {
    dateStyle: 'medium',
    timeStyle: value.includes(':') ? 'short' : undefined,
    timeZone: 'Africa/Kampala',
  }).format(date);
}
