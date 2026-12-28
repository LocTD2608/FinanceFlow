import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Platform,
  useWindowDimensions,
} from 'react-native';
import {
  ArrowDownLeft,
  ArrowUpRight,
  X,
  BellRing,
  AlertTriangle,
  Target,
} from 'lucide-react-native';
import { useNotificationStore, FinancialAlertNotification } from '../../store/useNotificationStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { COLORS, MOTION, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import { useReducedMotion } from '../Motion';

export default function BalanceToastBanner() {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 32, 420);
  const { currentNotification, dismiss } = useNotificationStore();
  const { toastEnabled } = useSettingsStore();
  const reducedMotion = useReducedMotion();
  const translateY = useRef(new Animated.Value(-150)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const dismissedIdRef = useRef<string | null>(null);
  const currentId = currentNotification?.id ?? null;

  useEffect(() => {
    activeAnimRef.current?.stop();
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const visibleY = Platform.OS === 'web' ? 16 : 48;

    if (currentNotification && toastEnabled) {
      dismissedIdRef.current = null;
      translateY.setValue(reducedMotion ? visibleY : -150);
      opacity.setValue(reducedMotion ? 1 : 0);

      if (!reducedMotion) {
        const enterAnim = Animated.parallel([
          Animated.spring(translateY, {
            toValue: visibleY,
            useNativeDriver: true,
            bounciness: 6,
            speed: 12,
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: MOTION.durationFast,
            useNativeDriver: true,
          }),
        ]);
        activeAnimRef.current = enterAnim;
        enterAnim.start();
      }

      // Auto dismiss after 4 seconds
      timerRef.current = setTimeout(() => {
        handleDismiss();
      }, 4000);
    } else {
      translateY.setValue(-150);
      opacity.setValue(0);
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      activeAnimRef.current?.stop();
    };
  }, [currentId, toastEnabled, reducedMotion]);

  const handleDismiss = () => {
    if (currentId && dismissedIdRef.current === currentId) return;
    dismissedIdRef.current = currentId;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    activeAnimRef.current?.stop();

    if (reducedMotion) {
      translateY.setValue(-150);
      opacity.setValue(0);
      dismiss();
      return;
    }

    const exitAnim = Animated.parallel([
      Animated.timing(translateY, {
        toValue: -150,
        duration: MOTION.durationNormal,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: MOTION.durationFast,
        useNativeDriver: true,
      }),
    ]);
    activeAnimRef.current = exitAnim;
    exitAnim.start(() => {
      if (dismissedIdRef.current === currentId) {
        dismiss();
      }
    });
  };

  if (!currentNotification || !toastEnabled) return null;

  if (currentNotification.kind === 'financial_alert') {
    const alert = currentNotification as FinancialAlertNotification;
    const isDanger = alert.level === 'danger';
    const isWarning = alert.level === 'warning';
    const isSuccess = alert.level === 'success';

    const cardStyle = isDanger
      ? styles.toastDanger
      : isWarning
      ? styles.toastWarning
      : isSuccess
      ? styles.toastSuccess
      : styles.toastInfo;

    const badgeStyle = isDanger
      ? styles.iconBadgeDanger
      : isWarning
      ? styles.iconBadgeWarning
      : isSuccess
      ? styles.iconBadgeSuccess
      : styles.iconBadgeInfo;

    const accentColor = isDanger
      ? COLORS.red
      : isWarning
      ? COLORS.amber
      : isSuccess
      ? COLORS.green
      : COLORS.info;

    return (
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.toastWrapper,
          {
            transform: [{ translateY }],
            opacity,
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.toastCard, { width: cardWidth }, cardStyle]}
          activeOpacity={0.9}
          onPress={handleDismiss}
        >
          {/* Left Icon Badge */}
          <View style={[styles.iconBadge, badgeStyle]}>
            {alert.type === 'savings_reminder' ? (
              <Target size={22} color={accentColor} />
            ) : isDanger || isWarning ? (
              <AlertTriangle size={22} color={accentColor} />
            ) : (
              <BellRing size={22} color={accentColor} />
            )}
          </View>

          {/* Content */}
          <View style={styles.contentCol}>
            <View style={styles.topRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1, paddingRight: 8 }}>
                <BellRing size={12} color={accentColor} />
                <Text style={[styles.titleText, { color: accentColor }]} numberOfLines={1}>
                  {alert.title}
                </Text>
              </View>
              <Text style={styles.timeText}>Vừa xong</Text>
            </View>

            <Text style={styles.alertBodyText} numberOfLines={3}>
              {alert.body}
            </Text>
          </View>

          {/* Close Button */}
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={handleDismiss}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Đóng thông báo"
          >
            <X size={16} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  const isIncome = currentNotification.direction === 'in';
  const formattedAmount = (currentNotification.amount || 0).toLocaleString('vi-VN') + ' đ';
  const formattedBalance =
    currentNotification.newBalance !== undefined
      ? `Số dư: ${currentNotification.newBalance.toLocaleString('vi-VN')} đ`
      : '';

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.toastWrapper,
        {
          transform: [{ translateY }],
          opacity,
        },
      ]}
    >
      <TouchableOpacity
        style={[styles.toastCard, { width: cardWidth }, isIncome ? styles.toastIncome : styles.toastExpense]}
        activeOpacity={0.9}
        onPress={handleDismiss}
      >
        {/* Left Icon Badge */}
        <View style={[styles.iconBadge, isIncome ? styles.iconBadgeIncome : styles.iconBadgeExpense]}>
          {isIncome ? (
            <ArrowDownLeft size={22} color={COLORS.green} />
          ) : (
            <ArrowUpRight size={22} color={COLORS.red} />
          )}
        </View>

        {/* Content */}
        <View style={styles.contentCol}>
          <View style={styles.topRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1, paddingRight: 8 }}>
              <BellRing size={12} color={isIncome ? COLORS.green : COLORS.red} />
              <Text style={styles.titleText} numberOfLines={1}>
                {isIncome ? 'Biến động số dư (+)' : 'Biến động số dư (-)'}
              </Text>
            </View>
            <Text style={styles.timeText}>Vừa xong</Text>
          </View>

          {/* Amount */}
          <Text
            style={[styles.amountText, isIncome ? styles.amountIncome : styles.amountExpense]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {isIncome ? `+ ${formattedAmount}` : `- ${formattedAmount}`}
          </Text>

          {/* Details: Wallet name & new balance */}
          <View style={styles.detailsRow}>
            <Text style={styles.walletText} numberOfLines={1} ellipsizeMode="tail">
              {currentNotification.walletName || 'Ví mặc định'}
            </Text>
            {formattedBalance ? (
              <Text
                style={styles.balanceText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                • {formattedBalance}
              </Text>
            ) : null}
          </View>

          {currentNotification.note ? (
            <Text style={styles.noteText} numberOfLines={1}>
              {currentNotification.note}
            </Text>
          ) : null}
        </View>

        {/* Close Button */}
        <TouchableOpacity
          style={styles.closeBtn}
          onPress={handleDismiss}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Đóng thông báo"
        >
          <X size={16} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toastWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 99999,
    elevation: 99999,
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  toastCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    ...SHADOWS.floatingNav,
  },
  toastIncome: {
    borderColor: COLORS.greenBorder,
    borderLeftWidth: 5,
    borderLeftColor: COLORS.green,
  },
  toastExpense: {
    borderColor: COLORS.redBorder,
    borderLeftWidth: 5,
    borderLeftColor: COLORS.red,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22, // /* circle */
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  iconBadgeIncome: {
    backgroundColor: COLORS.greenSoft,
  },
  iconBadgeExpense: {
    backgroundColor: COLORS.redSoft,
  },
  contentCol: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  titleText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timeText: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  amountText: {
    fontSize: 18,
    fontWeight: '900',
    marginVertical: 2,
  },
  amountIncome: {
    color: COLORS.green,
  },
  amountExpense: {
    color: COLORS.red,
  },
  detailsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACING.xs,
    marginTop: 2,
  },
  walletText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumDark,
    flexShrink: 1,
  },
  balanceText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  noteText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontStyle: 'italic',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    marginLeft: SPACING.sm,
    alignSelf: 'flex-start',
  },
  toastDanger: {
    borderColor: COLORS.redBorder,
    borderLeftWidth: 5,
    borderLeftColor: COLORS.red,
  },
  toastWarning: {
    borderColor: COLORS.amberBorder,
    borderLeftWidth: 5,
    borderLeftColor: COLORS.amber,
  },
  toastSuccess: {
    borderColor: COLORS.greenBorder,
    borderLeftWidth: 5,
    borderLeftColor: COLORS.green,
  },
  toastInfo: {
    borderColor: COLORS.infoBorder,
    borderLeftWidth: 5,
    borderLeftColor: COLORS.info,
  },
  iconBadgeDanger: {
    backgroundColor: COLORS.redSoft,
  },
  iconBadgeWarning: {
    backgroundColor: COLORS.amberSoft,
  },
  iconBadgeSuccess: {
    backgroundColor: COLORS.greenSoft,
  },
  iconBadgeInfo: {
    backgroundColor: COLORS.infoSoft,
  },
  alertBodyText: {
    fontSize: 13,
    color: COLORS.plumDark,
    lineHeight: 18,
    marginTop: SPACING.xs,
    fontWeight: '500',
  },
});
