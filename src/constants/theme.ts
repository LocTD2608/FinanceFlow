import { Platform, ViewStyle } from 'react-native';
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
