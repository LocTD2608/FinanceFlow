import { Platform, TextStyle, ViewStyle } from 'react-native';
import {
  Banknote,
  Car,
  Coffee,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Laptop,
  Plane,
  Receipt,
  Send,
  ShieldCheck,
  ShoppingBag,
  Target,
  User,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import type { IconKey, IconPoolEntry } from '../types/finance';

export const COLORS = {
  bgApp: '#FAF8FC',
  bgOuter: '#ECE8F2',
  bgSoft: '#F7F5FA',
  bgPill: '#F5F3F8',
  bgChip: '#F2EEF7',
  bgBorder: '#EFEBF4',
  bgBorderStrong: '#E6DDF0',
  plumDark: '#2D2235',
  plumDeep: '#18141E',
  plumAccent: '#5E3D7A',
  plumSoft: '#6E4B8E',
  plumLight: '#8F6AB2',
  textPrimary: '#18141E',
  textSecondary: '#5C5566',
  textMuted: '#8E8899',
  textSubtle: '#7A7485',
  textBody: '#3A3344',
  placeholder: '#B6B0C4',
  green: '#15803D',
  greenSoft: '#E6F6EC',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  amber: '#B45309',
  amberSoft: '#FFFBEB',
  white: '#FFFFFF',
  qrDark: '#1C1624',

  // Surfaces & glass
  surface: '#FFFFFF',
  surfaceMuted: '#F7F5FA',
  surfaceSubtle: '#F3EFF8',
  surfaceGlass: 'rgba(255, 255, 255, 0.88)',
  surfaceGlassStrong: 'rgba(255, 255, 255, 0.96)',
  surfaceGlassBorder: 'rgba(255, 255, 255, 0.85)',
  plumTint: 'rgba(45, 34, 53, 0.06)',
  plumTintStrong: 'rgba(94, 61, 122, 0.12)',

  // Dark Plum Executive tokens
  surfaceDark: '#16111D',
  surfaceDarkElevated: '#221A2D',
  surfaceDarkCard: '#2A2038',
  surfaceDarkBorder: 'rgba(255, 255, 255, 0.12)',
  textOnDark: '#FAF8FC',
  textOnDarkMuted: '#B7ACC8',
  overlay: 'rgba(24, 20, 30, 0.52)',
  overlayStrong: 'rgba(24, 20, 30, 0.72)',

  // Semantic statuses & wallet/brand accents
  info: '#4F5D95',
  infoSoft: '#EEF1FA',
  greenBorder: '#BBF7D0',
  redBorder: '#FECACA',
  amberBorder: '#FDE68A',
  infoBorder: '#C7D2FE',
  walletCash: '#15803D',
  walletBank: '#5E3D7A',
  walletSavings: '#B45309',
  brandGoogle: '#4285F4',
  brandFacebook: '#1877F2',
  brandApple: '#18141E',
} as const;

export const AURORA_PALETTE = {
  backdropGradient: ['#D5CAE8', '#E5DDF1', '#F5ECF0', '#FAF8FC'] as const,
  blobs: {
    lavenderMist: '#AFA0D6',
    lilacPearl: '#CBB5DF',
    blushIvory: '#F5DAE4',
    periwinkleMist: '#B9B5E6',
  },
  authWaves: {
    welcome: ['#B9A4E6', '#D4C5EE', '#EEDCE5'] as const,
    signup: ['#6E4B8E', '#9E7EC8', '#DFBFD3'] as const,
    setup: ['#4A3659', '#7B589E', '#C7B8EA'] as const,
    login: ['#5E3D7A', '#8F6AB2', '#D7BFE5'] as const,
    signupOrb: '#F5B5C5',
    setupOrb: '#F2ECFA',
    ridgeWelcome: 'rgba(110, 75, 142, 0.45)',
    ridgeAuth: 'rgba(94, 61, 122, 0.52)',
    hillWelcome: 'rgba(149, 115, 184, 0.48)',
    hillAuth: 'rgba(143, 106, 178, 0.48)',
  },
} as const;

export const SYSTEM_CATEGORY_PALETTE = [
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#10B981',
  '#06B6D4',
  '#0284C7',
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#64748B',
] as const;

export const RADIUS = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const TYPOGRAPHY: Record<
  'display' | 'h1' | 'h2' | 'h3' | 'body' | 'bodyMuted' | 'caption' | 'label' | 'tabularNum',
  TextStyle
> = {
  display: {
    fontSize: 32,
    fontWeight: '800',
    lineHeight: 38,
    letterSpacing: -0.6,
    color: COLORS.textPrimary,
  },
  h1: {
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 30,
    letterSpacing: -0.4,
    color: COLORS.textPrimary,
  },
  h2: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
    letterSpacing: -0.2,
    color: COLORS.textPrimary,
  },
  h3: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    color: COLORS.textPrimary,
  },
  body: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    color: COLORS.textBody,
  },
  bodyMuted: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
    color: COLORS.textMuted,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 14,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: COLORS.textSubtle,
  },
  tabularNum: {
    fontVariant: ['tabular-nums'],
  },
};

export const MOTION = {
  springSnappy: { tension: 260, friction: 22 },
  springGentle: { tension: 170, friction: 20 },
  springTab: { tension: 240, friction: 24 },
  pressScale: 0.965,
  durationFast: 150,
  durationNormal: 230,
  durationSheet: 270,
} as const;

export const HAIRLINE_WIDTH = 0.75;

const makeShadow = (
  color: string,
  offsetY: number,
  opacity: number,
  radius: number,
  elevation: number
): ViewStyle =>
  Platform.select({
    ios: {
      shadowColor: color,
      shadowOffset: { width: 0, height: offsetY },
      shadowOpacity: opacity,
      shadowRadius: radius,
    },
    android: {
      elevation,
    },
    default: {
      shadowColor: color,
      shadowOffset: { width: 0, height: offsetY },
      shadowOpacity: opacity,
      shadowRadius: radius,
    },
  }) as ViewStyle;

export const SHADOWS = {
  glassCard: makeShadow('#442E5C', 10, 0.11, 20, 6),
  glassOrb: makeShadow('#442E5C', 4, 0.08, 10, 3),
  activePill: makeShadow('#2D2235', 4, 0.2, 10, 4),
  plumCta: makeShadow('#2D2235', 8, 0.26, 16, 6),
  bottomSheet: makeShadow('#2D2235', -8, 0.08, 22, 8),
  floatingNav: makeShadow('#2D2235', 10, 0.16, 22, 10),
  centerOrb: makeShadow('#2D2235', 8, 0.28, 16, 8),
  aiCard: makeShadow('#2D2235', 14, 0.16, 28, 12),
};

export const ICON_MAP: Record<IconKey, LucideIcon> = {
  coffee: Coffee,
  bag: ShoppingBag,
  car: Car,
  receipt: Receipt,
  utensils: Utensils,
  game: Gamepad2,
  health: HeartPulse,
  gift: Gift,
  edu: GraduationCap,
  plane: Plane,
  banknote: Banknote,
  send: Send,
  shield: ShieldCheck,
  laptop: Laptop,
  target: Target,
  wallet: Wallet,
  user: User,
};

export const resolveIcon = (key?: IconKey | string): LucideIcon => {
  if (key && key in ICON_MAP) {
    return ICON_MAP[key as IconKey];
  }
  return Coffee;
};

export const BUDGET_ICON_POOL: IconPoolEntry[] = [
  { id: 'coffee', label: 'Ăn uống', icon: Coffee },
  { id: 'bag', label: 'Mua sắm', icon: ShoppingBag },
  { id: 'car', label: 'Di chuyển', icon: Car },
  { id: 'receipt', label: 'Hóa đơn', icon: Receipt },
  { id: 'utensils', label: 'Nhà hàng', icon: Utensils },
  { id: 'game', label: 'Giải trí', icon: Gamepad2 },
  { id: 'health', label: 'Sức khỏe', icon: HeartPulse },
  { id: 'gift', label: 'Quà tặng', icon: Gift },
  { id: 'edu', label: 'Học tập', icon: GraduationCap },
  { id: 'plane', label: 'Du lịch', icon: Plane },
];

export const BUDGET_COLOR_POOL = [
  { id: 'plum', label: 'Tím trầm', hex: '#6E4B8E' },
  { id: 'orchid', label: 'Tím oải hương', hex: '#8F6AB2' },
  { id: 'indigo', label: 'Xanh chàm', hex: '#4F5D95' },
  { id: 'emerald', label: 'Xanh ngọc', hex: '#2E7D6B' },
  { id: 'amber', label: 'Hổ phách', hex: '#C67D30' },
  { id: 'rose', label: 'Hồng phấn đậm', hex: '#B85D7A' },
];

export const fmtVND = (num: number | string): string => {
  const abs = Math.abs(Math.round(Number(num) || 0));
  return abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export const fmtUSDT = (num: number | string): string => {
  const abs = Math.abs(Number(num) || 0);
  return abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return 'FF';
};
export const THEME = {
  colors: {
    ...COLORS,
    primary: COLORS.plumDark,
    primaryText: COLORS.white,
  },
  shadow: SHADOWS.glassCard,
};
