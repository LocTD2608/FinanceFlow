import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArrowLeft, Download, Landmark, KeyRound, Send } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { securityApi } from '../../api/security';
import { FieldError } from '../../components/FieldError';
import ForgotPinModal from '../../components/ForgotPinModal';
import { KeyboardScreenRoot, scheduleScrollTo } from '../../components/KeyboardScreenRoot';
import {
  AnimatedReceiptCheck,
  OnigiriStageEffects,
  SnoweReceiptWaving,
} from '../../components/Mascots';
import { MoneyFigure } from '../../components/MoneyFigure';
import { TactilePressable } from '../../components/Motion';
import { NumericKeypad, PinDots } from '../../components/PinInputModal';
import PinSetupModal from '../../components/PinSetupModal';
import { TactileButton } from '../../components/ui/Primitives';
import { AURORA_PALETTE, COLORS, fmtVND, RADIUS, resolveIcon, SHADOWS, SPACING } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import { formatBalanceWithUnit } from '../../utils/balanceMask';
import {
  buildPaymentCategoryOptions,
  normalizePaymentCategoryName,
} from '../../utils/paymentCategories';
import { exportTransferReceipt } from '../../utils/receiptExporter';
import { useKeyboardInset } from '../../utils/useKeyboardInset';

export const TransferInputScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const privacyHideBalances = useAuthStore((st) => st.privacyHideBalances);
  const { keyboardVisible, keyboardHeight } = useKeyboardInset();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const categoryOptions = useMemo(
    () =>
      buildPaymentCategoryOptions(s.expenseCategories, s.budgets, {
        includeTransferShortcut: true,
      }),
    [s.expenseCategories, s.budgets]
  );
  const insets = useSafeAreaInsets();
  const [checkingRecipient, setCheckingRecipient] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    recipient?: string;
    amount?: string;
    category?: string;
    note?: string;
  }>({});

  const recipientRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const amountRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const noteRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  const activeBankWallet =
    s.bankWallets.find((w) => String(w._id || w.id) === s.selectedBankWalletId) ||
    s.bankWallets[0];
  const displayBalance =
    token && s.bankWallets.length > 0
      ? Number(activeBankWallet?.balance ?? 0)
      : s.virtualBalance;

  const handleVerify = async (raw?: string) => {
    setCheckingRecipient(true);
    setFieldErrors((prev) => ({ ...prev, recipient: undefined }));
    try {
      await s.verifyRecipientAccount(raw);
    } finally {
      setCheckingRecipient(false);
    }
  };

  const handleProceedTransfer = () => {
    const val = parseInt(String(s.transferAmount).replace(/[^\d]/g, ''), 10) || 0;
    const nextErrors: {
      recipient?: string;
      amount?: string;
      category?: string;
      note?: string;
    } = {};

    if (!s.verifiedRecipient) {
      nextErrors.recipient =
        'Vui lòng nhập hoặc chọn người nhận và bấm "Kiểm tra" trước khi chuyển.';
    } else if (token && !s.verifiedRecipient.id) {
      nextErrors.recipient =
        'Người nhận chưa được xác thực trên hệ thống. Vui lòng nhập STK/SĐT/Username và bấm "Kiểm tra".';
    } else if (token && Array.isArray(s.verifiedRecipient.bankWallets)) {
      if (s.verifiedRecipient.bankWallets.length === 0) {
        nextErrors.recipient = 'Người nhận chưa mở Ví ngân hàng nên chưa thể nhận chuyển khoản.';
      } else if (!s.selectedRecipientBankId) {
        nextErrors.recipient = 'Vui lòng chọn ngân hàng nhận của người nhận.';
      }
    }

    if (token && s.bankWallets.length === 0) {
      nextErrors.amount = 'Bạn chưa có Ví ngân hàng. Vui lòng tạo ví ở Trang chủ.';
    } else if (val <= 0) {
      nextErrors.amount = 'Vui lòng nhập số tiền cần chuyển lớn hơn 0 ₫.';
    } else if (token && (val < 1000 || val > 10000000)) {
      nextErrors.amount = 'Số tiền chuyển P2P mỗi lần phải từ 1.000 ₫ đến 10.000.000 ₫.';
    } else if (val > displayBalance) {
      const walletLabel = activeBankWallet?.name || 'Ví ngân hàng';
      nextErrors.amount = `${walletLabel} hiện chỉ còn ${fmtVND(displayBalance)} ₫.`;
    }

    if (!s.transferCategory) {
      nextErrors.category = 'Vui lòng chọn danh mục giao dịch.';
    }
    if (s.transferCategory === 'Khác' && !s.transferNote.trim()) {
      nextErrors.note = 'Khi chọn danh mục "Khác", bắt buộc nhập ghi chú cụ thể.';
    }

    if (nextErrors.recipient || nextErrors.amount || nextErrors.category || nextErrors.note) {
      setFieldErrors(nextErrors);
      if (nextErrors.recipient) recipientRef.current?.focus?.();
      else if (nextErrors.amount) amountRef.current?.focus?.();
      else if (nextErrors.note) noteRef.current?.focus?.();
      return;
    }

    setFieldErrors({});
    s.proceedTransfer();
  };

  return (
    <KeyboardScreenRoot
      keyboardHeight={keyboardHeight}
      style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}
    >
      <View style={styles.headerRow}>
        <TactilePressable
          minTouchTarget
          onPress={() => s.setActiveScreen('05_home')}
          style={styles.whiteBackBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại Trang chủ"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitle}>Chuyển tiền P2P</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View
        style={[
          styles.whiteSheet,
          { paddingBottom: keyboardVisible ? 12 : Math.max(insets.bottom, 12) + 104 },
          keyboardVisible && { paddingTop: 14 },
        ]}
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 15, paddingBottom: 24 }}
        >
          {/* Chọn Ví ngân hàng nguồn */}
          {s.bankWallets.length > 0 && (
            <View>
              <Text style={styles.stepLabel}>Nguồn tiền (Ví ngân hàng)</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, marginTop: 8 }}
              >
                {s.bankWallets.map((bw) => {
                  const bwId = String(bw._id || bw.id || '');
                  const active = (activeBankWallet && String(activeBankWallet._id || activeBankWallet.id) === bwId);
                  return (
                    <TactilePressable
                      key={bwId}
                      onPress={() => s.setField('selectedBankWalletId', bwId)}
                      style={[styles.walletSourceChip, active && styles.walletSourceChipActive]}
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn ví ${bw.name}`}
                    >
                      <Landmark size={13} color={active ? COLORS.white : COLORS.plumAccent} />
                      <Text
                        style={[
                          styles.walletSourceText,
                          active && styles.walletSourceTextActive,
                        ]}
                      >
                        {bw.name} • {formatBalanceWithUnit(bw.balance, privacyHideBalances)}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <View>
            <View style={styles.labelRow}>
              <Text style={styles.stepLabel}>1. Người nhận (STK / SĐT / Email / Username)</Text>
              <Text style={styles.balanceHint}>
                Khả dụng: {formatBalanceWithUnit(displayBalance, privacyHideBalances)}
              </Text>
            </View>

            <View style={styles.stkInputRow}>
              <TextInput
                ref={recipientRef}
                value={s.recipientStkInput}
                onChangeText={(t) => {
                  s.setField('recipientStkInput', t);
                  s.setField('verifiedRecipient', null);
                  s.setField('selectedRecipientBankId', null);
                  s.setField('recipientError', '');
                  if (fieldErrors.recipient) {
                    setFieldErrors((prev) => ({ ...prev, recipient: undefined }));
                  }
                }}
                autoCapitalize="none"
                placeholder="Nhập STK 10 số, SĐT hoặc @username..."
                placeholderTextColor={COLORS.placeholder}
                style={[styles.stkInput, !!fieldErrors.recipient && { borderColor: COLORS.red, borderWidth: 1.5 }]}
              />
              <TactilePressable
                onPress={() => void handleVerify()}
                disabled={checkingRecipient}
                style={styles.checkStkBtn}
                accessibilityRole="button"
                accessibilityLabel="Kiểm tra người nhận"
              >
                {checkingRecipient ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.checkStkText}>Kiểm tra</Text>
                )}
              </TactilePressable>
            </View>

            {s.quickContacts.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 16, marginTop: 12 }}
              >
                {s.quickContacts.slice(0, 6).map((c) => {
                  const isPicked = s.verifiedRecipient?.stk === c.handle;
                  return (
                    <TactilePressable
                      key={c.id}
                      onPress={() => {
                        s.setField('recipientStkInput', c.handle);
                        if (token) {
                          void handleVerify(c.handle);
                        } else {
                          s.setField('verifiedRecipient', {
                            name: c.name,
                            stk: c.handle,
                            tag: c.tag,
                          });
                          s.setField('recipientError', '');
                        }
                      }}
                      style={styles.avatarItem}
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn ${c.name}`}
                    >
                      <View style={[styles.avatarCircle, isPicked && styles.avatarPicked]}>
                        <Text
                          style={[styles.avatarInitials, isPicked && { color: COLORS.white }]}
                        >
                          {c.initials}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.avatarName,
                          isPicked && { fontWeight: '700', color: COLORS.plumDark },
                        ]}
                      >
                        {c.name}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </ScrollView>
            )}

            {s.verifiedRecipient ? (
              <View>
                <View style={styles.verifiedBox}>
                  <Text style={styles.verifiedName}>
                    ✓ {s.verifiedRecipient.name} ({s.verifiedRecipient.tag})
                  </Text>
                  <Text style={styles.verifiedStk}>{s.verifiedRecipient.stk}</Text>
                </View>

                {Array.isArray(s.verifiedRecipient.bankWallets) && (
                  <View style={{ marginTop: 10 }}>
                    {s.verifiedRecipient.bankWallets.length === 0 ? (
                      <View style={styles.noBankBox}>
                        <Text style={styles.noBankText}>
                          Người nhận chưa mở Ví ngân hàng nên chưa thể nhận chuyển khoản.
                        </Text>
                      </View>
                    ) : s.verifiedRecipient.bankWallets.length === 1 ? (
                      <View style={styles.singleBankPill}>
                        <Landmark size={13} color={COLORS.plumAccent} />
                        <Text style={styles.singleBankText}>
                          Ngân hàng nhận: {s.verifiedRecipient.bankWallets[0].name}
                        </Text>
                      </View>
                    ) : (
                      <View>
                        <Text style={styles.stepLabel}>
                          Chọn ngân hàng nhận của {s.verifiedRecipient.name}
                        </Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={{ gap: 8, marginTop: 6 }}
                        >
                          {s.verifiedRecipient.bankWallets.map((bw) => {
                            const active = s.selectedRecipientBankId === bw.id;
                            return (
                              <TactilePressable
                                key={bw.id}
                                onPress={() => s.setField('selectedRecipientBankId', bw.id)}
                                style={[
                                  styles.walletSourceChip,
                                  active && styles.walletSourceChipActive,
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel={`Chọn ngân hàng nhận ${bw.name}`}
                              >
                                <Landmark
                                  size={13}
                                  color={active ? COLORS.white : COLORS.plumAccent}
                                />
                                <Text
                                  style={[
                                    styles.walletSourceText,
                                    active && styles.walletSourceTextActive,
                                  ]}
                                >
                                  {bw.name}
                                </Text>
                              </TactilePressable>
                            );
                          })}
                        </ScrollView>
                      </View>
                    )}
                  </View>
                )}
              </View>
            ) : s.recipientError || fieldErrors.recipient ? (
              <FieldError message={s.recipientError || fieldErrors.recipient} />
            ) : (
              <Text style={styles.hintText}>
                Cần kiểm tra & xác nhận tài khoản tồn tại trên hệ thống trước khi nhập số tiền.
              </Text>
            )}
          </View>

          <View
            style={[
              styles.amountSection,
              !s.verifiedRecipient && { opacity: 0.45 },
              !!fieldErrors.amount && { borderColor: COLORS.red, borderWidth: 1.5 },
            ]}
          >
            <Text style={styles.amountTitle}>2. Số tiền chuyển (₫)</Text>
            <TextInput
              ref={amountRef}
              editable={!!s.verifiedRecipient}
              keyboardType="numeric"
              value={s.transferAmount}
              onFocus={() => scheduleScrollTo(scrollRef, 160)}
              onChangeText={(t) => {
                s.setField('transferAmount', t.replace(/[^\d]/g, ''));
                if (fieldErrors.amount) {
                  setFieldErrors((prev) => ({ ...prev, amount: undefined }));
                }
              }}
              placeholder={s.verifiedRecipient ? '0' : 'Xác nhận người nhận trước'}
              placeholderTextColor={COLORS.placeholder}
              style={styles.bigAmountInput}
            />
            <FieldError message={fieldErrors.amount} />
          </View>

          <View>
            <Text style={styles.stepLabel}>
              3. Danh mục giao dịch <Text style={{ color: COLORS.red }}>*</Text>
            </Text>
            <View style={[styles.chipWrap, { marginTop: SPACING.sm }]}>
              {categoryOptions.map((cat) => {
                const active =
                  (!!cat.id && s.transferCategoryId === cat.id) ||
                  (cat.isTransferShortcut
                    ? s.transferCategory === 'Chuyển khoản'
                    : normalizePaymentCategoryName(s.transferCategory) ===
                      normalizePaymentCategoryName(cat.name));
                const CatIcon = resolveIcon(cat.iconKey);
                return (
                  <TactilePressable
                    key={cat.key}
                    onPress={() => {
                      s.setField('transferCategory', cat.name);
                      s.setField('transferCategoryId', cat.id || null);
                      if (fieldErrors.category || (cat.name !== 'Khác' && fieldErrors.note)) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          category: undefined,
                          note: cat.name !== 'Khác' ? undefined : prev.note,
                        }));
                      }
                    }}
                    style={[
                      styles.catChip,
                      cat.hasBudget && !active && styles.catChipBudgeted,
                      active && styles.catChipActive,
                      !active && !!fieldErrors.category && { borderColor: COLORS.red, borderWidth: 1 },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Danh mục ${cat.name}`}
                  >
                    <CatIcon size={13} color={active ? COLORS.white : cat.color || COLORS.plumAccent} />
                    <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                      {cat.name}
                    </Text>
                    {cat.hasBudget && (
                      <View
                        style={[
                          styles.budgetDot,
                          active && styles.budgetDotActive,
                        ]}
                      />
                    )}
                  </TactilePressable>
                );
              })}
            </View>
            <FieldError message={fieldErrors.category} />
          </View>

          <View>
            <Text style={styles.stepLabel}>
              4. Ghi chú giao dịch{' '}
              {s.transferCategory === 'Khác' && (
                <Text style={{ color: COLORS.red }}>(Bắt buộc khi chọn Khác)</Text>
              )}
            </Text>
            <TextInput
              ref={noteRef}
              value={s.transferNote}
              onFocus={() => scheduleScrollTo(scrollRef, 'end')}
              onChangeText={(t) => {
                s.setField('transferNote', t);
                if (fieldErrors.note) {
                  setFieldErrors((prev) => ({ ...prev, note: undefined }));
                }
              }}
              placeholder={
                s.transferCategory === 'Khác'
                  ? 'Nhập lý do cụ thể (bắt buộc)...'
                  : 'Nhập lời nhắn chuyển tiền...'
              }
              placeholderTextColor={COLORS.placeholder}
              style={[
                styles.noteInput,
                (!!fieldErrors.note || (s.transferCategory === 'Khác' && !s.transferNote.trim())) && {
                  borderColor: fieldErrors.note ? COLORS.red : COLORS.amber,
                  borderWidth: 1.5,
                },
              ]}
            />
            <FieldError message={fieldErrors.note} />
          </View>
        </ScrollView>

        <TactileButton
          label="Tiếp tục xác nhận"
          variant="primary"
          size="lg"
          fullWidth
          leftIcon={<Send size={15} color={COLORS.white} />}
          onPress={handleProceedTransfer}
          style={s.elevated ? SHADOWS.plumCta : undefined}
        />
      </View>
    </KeyboardScreenRoot>
  );
};

export const TransferConfirmScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const amt = parseInt(String(s.transferAmount).replace(/[^\d]/g, ''), 10) || 0;
  const activeBankWallet =
    s.bankWallets.find((w) => String(w._id || w.id) === s.selectedBankWalletId) ||
    s.bankWallets[0];
  const sourceLabel = activeBankWallet?.name || 'Ví ngân hàng';
  const recipientBankLabel =
    s.verifiedRecipient?.bankWallets?.find((b) => b.id === s.selectedRecipientBankId)?.name ||
    s.verifiedRecipient?.bankWallets?.[0]?.name ||
    'Ví ngân hàng';

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <TactilePressable
          minTouchTarget
          onPress={() => s.setActiveScreen('12_transfer')}
          style={styles.whiteBackBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại nhập chuyển tiền"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitle}>Xác nhận chuyển tiền</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={[styles.whiteSheet, { paddingBottom: Math.max(insets.bottom, 12) + 104 }]}>
        <View style={{ gap: 18 }}>
          <View style={{ alignItems: 'center', paddingVertical: 12 }}>
            <Text style={styles.hintText}>Số tiền chuyển từ {sourceLabel}</Text>
            <View style={{ marginTop: 4 }}>
              <MoneyFigure value={fmtVND(amt)} unit="₫" fontSize={28} />
            </View>
          </View>

          <View style={styles.detailTable}>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Ví nguồn</Text>
              <Text style={styles.detailVal}>{sourceLabel}</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Người nhận</Text>
              <Text style={styles.detailVal}>
                {s.verifiedRecipient ? s.verifiedRecipient.name : 'Người nhận'}
              </Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Ngân hàng nhận</Text>
              <Text style={[styles.detailVal, { color: COLORS.plumAccent }]}>
                {recipientBankLabel}
              </Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Định danh</Text>
              <Text style={styles.detailVal}>
                {s.verifiedRecipient ? s.verifiedRecipient.stk : s.recipientStkInput}
              </Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Danh mục</Text>
              <Text style={[styles.detailVal, { color: COLORS.plumAccent }]}>
                {s.transferCategory}
              </Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Ghi chú</Text>
              <Text style={styles.detailVal}>
                {s.transferNote.trim() || 'Chuyển tiền P2P'}
              </Text>
            </View>
          </View>
        </View>

        <TactileButton
          label="Nhập mã PIN xác nhận"
          variant="primary"
          size="lg"
          fullWidth
          onPress={() => s.setActiveScreen('13b_transfer_otp')}
          style={s.elevated ? SHADOWS.plumCta : undefined}
        />
      </View>
    </View>
  );
};

export const TransferOtpScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();

  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [showForgotPin, setShowForgotPin] = useState(false);

  useEffect(() => {
    setPin('');
    setPinError('');
    if (!token) return;
    let mounted = true;
    securityApi.getPinStatus(token).then((res) => {
      if (!mounted) return;
      if (res.success && res.data) {
        if (!res.data.hasPin) {
          setShowPinSetup(true);
        } else if (res.data.isLocked) {
          setPinError(
            `Mã PIN đang tạm khóa. Vui lòng thử lại sau ${res.data.lockRemainingSeconds}s hoặc khôi phục qua OTP Email.`
          );
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, [token]);

  const submitPin = async (pinCode: string) => {
    if (pinCode.length !== 6 || submitting) return;
    setSubmitting(true);
    setPinError('');
    try {
      const res = await s.submitTransferWithPin(pinCode);
      if (!res.success) {
        if (res.code === 'PIN_NOT_SET') {
          setShowPinSetup(true);
          setPin('');
          return;
        }
        const isPinCode =
          res.code === 'PIN_INVALID' ||
          res.code === 'PIN_LOCKED' ||
          res.code === 'PIN_NOT_SET';
        if (
          !isPinCode &&
          /người nhận không hợp lệ/i.test(res.message || '')
        ) {
          setPin('');
          setPinError(
            res.message || 'Thông tin người nhận không hợp lệ. Vui lòng quay lại kiểm tra người nhận.'
          );
          return;
        }
        setPinError(res.message || (isPinCode ? 'Mã PIN không chính xác.' : 'Không thể thực hiện chuyển tiền.'));
        setPin('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePressDigit = (d: string) => {
    if (submitting || pin.length >= 6) return;
    const next = pin + d;
    setPin(next);
    setPinError('');
    if (next.length === 6) {
      void submitPin(next);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
      <View style={styles.headerRow}>
        <TactilePressable
          minTouchTarget
          onPress={() => s.setActiveScreen('13_transfer_confirm')}
          style={styles.whiteBackBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại xác nhận"
        >
          <ArrowLeft size={17} color={COLORS.plumDark} />
        </TactilePressable>
        <Text style={styles.headerTitle}>Xác thực PIN giao dịch</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View
        style={[
          styles.whiteSheet,
          { justifyContent: 'flex-start', paddingTop: 14, paddingBottom: 16 },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom, 16) + 24,
            gap: 14,
          }}
        >
          <View style={{ alignItems: 'center' }}>
            <View style={styles.railBadge}>
              <Text style={styles.railBadgeText}>Bảo mật PIN 6 số & OTP Email</Text>
            </View>
            <Text style={[styles.otpTitle, { marginTop: 8 }]}>Nhập mã PIN 6 chữ số</Text>
            <Text style={styles.otpSub}>
              Xác nhận chuyển {fmtVND(parseInt(s.transferAmount || '0', 10))} ₫ tới{' '}
              {s.verifiedRecipient?.name || 'người nhận'}
            </Text>

            <View style={{ marginTop: 6 }}>
              <PinDots value={pin} hasError={!!pinError} />
            </View>

            {submitting && (
              <ActivityIndicator size="small" color={COLORS.plumAccent} style={{ marginTop: 6 }} />
            )}

            {!!pinError && (
              <Text style={[styles.errorText, { textAlign: 'center', marginTop: 6 }]}>
                {pinError}
              </Text>
            )}

            <TactilePressable
              onPress={() => setShowForgotPin(true)}
              style={[styles.forgotPinLink, { marginTop: 8 }]}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Quên mã PIN? Nhận OTP qua Email"
            >
              <KeyRound size={13} color={COLORS.plumAccent} />
              <Text style={styles.forgotPinText}>Quên mã PIN? Nhận OTP qua Email</Text>
            </TactilePressable>
          </View>

          <NumericKeypad
            compact
            onPressDigit={handlePressDigit}
            onPressDelete={() => {
              if (!submitting) setPin((p) => p.slice(0, -1));
            }}
            disabled={submitting}
          />
        </ScrollView>
      </View>

      <PinSetupModal
        visible={showPinSetup}
        token={token || undefined}
        onSuccess={() => {
          setShowPinSetup(false);
          setPinError('');
        }}
        onCancel={() => {
          setShowPinSetup(false);
          s.setActiveScreen('13_transfer_confirm');
        }}
      />

      <ForgotPinModal
        visible={showForgotPin}
        token={token || undefined}
        onSuccess={() => {
          setShowForgotPin(false);
          setPin('');
          setPinError('');
        }}
        onCancel={() => setShowForgotPin(false)}
      />
    </View>
  );
};

export const TransferSuccessScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const [receiptNotice, setReceiptNotice] = useState<string | null>(null);
  const [exportingReceipt, setExportingReceipt] = useState(false);
  const receiptSvgRef = useRef<{ toDataURL?: (cb: (base64: string) => void) => void } | null>(null);
  const sentVal = parseInt(String(s.transferAmount).replace(/[^\d]/g, ''), 10) || 0;
  const recipientLabel = s.verifiedRecipient ? s.verifiedRecipient.name : 'Người nhận';
  const recipientStk = s.verifiedRecipient ? s.verifiedRecipient.stk : s.recipientStkInput;
  const activeBankWallet =
    s.bankWallets.find((w) => String(w._id || w.id) === s.selectedBankWalletId) ||
    s.bankWallets[0];
  const sourceLabel = activeBankWallet?.name || 'Ví ngân hàng';
  const recipientBankLabel =
    s.verifiedRecipient?.bankWallets?.find((b) => b.id === s.selectedRecipientBankId)?.name ||
    s.verifiedRecipient?.bankWallets?.[0]?.name ||
    'Ví ngân hàng';
  const receiptTimestamp = useRef(
    (() => {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(
        now.getHours()
      )}:${pad(now.getMinutes())}`;
    })()
  ).current;
  const receiptTxDisplay = s.lastTransferTxId
    ? `#${s.lastTransferTxId.slice(-8).toUpperCase()}`
    : '#FINANCEFLOW';
  const receiptNoteText = s.transferNote.trim() || 'Chuyển tiền P2P';
  const receiptRows: Array<[string, string]> = [
    ['Người nhận', recipientLabel],
    ['Ngân hàng nhận', recipientBankLabel],
    ['Số tài khoản', recipientStk || '—'],
    ['Nguồn tiền & Danh mục', `${sourceLabel} • ${s.transferCategory || 'Chuyển khoản'}`],
    ['Mã giao dịch', receiptTxDisplay],
    ['Thời gian', receiptTimestamp],
    ['Nội dung', receiptNoteText.length > 32 ? `${receiptNoteText.slice(0, 29)}...` : receiptNoteText],
  ];

  const captureReceiptPngBase64 = (): Promise<string | undefined> =>
    new Promise((resolve) => {
      if (Platform.OS === 'web' || typeof receiptSvgRef.current?.toDataURL !== 'function') {
        resolve(undefined);
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(undefined);
        }
      }, 1500);
      try {
        receiptSvgRef.current.toDataURL((b64: string) => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(b64 || undefined);
          }
        });
      } catch {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(undefined);
        }
      }
    });

  return (
    <View style={styles.root}>
      <Svg width="100%" height={340} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="receiptBg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={AURORA_PALETTE.backdropGradient[0]} />
            <Stop offset="34%" stopColor={AURORA_PALETTE.backdropGradient[1]} />
            <Stop offset="70%" stopColor={AURORA_PALETTE.backdropGradient[2]} />
            <Stop offset="100%" stopColor={COLORS.white} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#receiptBg)" />
      </Svg>

      <View style={[styles.receiptStage, { paddingTop: Math.max(insets.top, 14) + 10 }]}>
        <OnigiriStageEffects burst />
        <View style={styles.receiptTopBar}>
          <TactilePressable
            minTouchTarget
            onPress={() => s.setActiveScreen('05_home')}
            style={styles.whiteBackBtn}
            accessibilityRole="button"
            accessibilityLabel="Quay lại Trang chủ"
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </TactilePressable>
          <View style={styles.successPill}>
            <Text style={styles.successPillText}>Chuyển tiền thành công</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>
        <View style={{ marginBottom: -22, zIndex: 10 }}>
          <SnoweReceiptWaving />
        </View>
      </View>

      <View style={[styles.receiptSheet, s.elevated && SHADOWS.aiCard]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
          <View style={{ alignItems: 'center' }}>
            <AnimatedReceiptCheck />
            <Text style={[styles.hintText, { marginTop: 10 }]}>Số tiền đã chuyển</Text>
            <View style={{ marginTop: 2 }}>
              <MoneyFigure sign="-" value={fmtVND(sentVal)} unit="₫" fontSize={28} />
            </View>
          </View>

          <View style={styles.detailTable}>
            <View style={styles.detailRow}>
              <Text style={styles.detailKey}>Người nhận</Text>
              <Text style={[styles.detailVal, { fontWeight: '700' }]}>{recipientLabel}</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Ngân hàng nhận</Text>
              <Text style={[styles.detailVal, { color: COLORS.plumAccent }]}>
                {recipientBankLabel}
              </Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Định danh</Text>
              <Text style={styles.detailVal}>{recipientStk}</Text>
            </View>
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Nguồn tiền & Danh mục</Text>
              <Text style={[styles.detailVal, { color: COLORS.plumAccent }]}>
                {sourceLabel} • {s.transferCategory || 'Chuyển khoản'}
              </Text>
            </View>
            {!!s.lastTransferTxId && (
              <View style={[styles.detailRow, styles.hairlineTop]}>
                <Text style={styles.detailKey}>Mã giao dịch</Text>
                <Text numberOfLines={1} style={[styles.detailVal, { maxWidth: 185 }]}>
                  #{s.lastTransferTxId.slice(-8).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={[styles.detailRow, styles.hairlineTop]}>
              <Text style={styles.detailKey}>Nội dung</Text>
              <Text numberOfLines={1} style={[styles.detailVal, { maxWidth: 185 }]}>
                {s.transferNote.trim() || 'Chuyển tiền P2P'}
              </Text>
            </View>
          </View>
        </ScrollView>

        {receiptNotice ? (
          <View style={styles.receiptNoticeBox}>
            <Text style={styles.receiptNoticeText}>{receiptNotice}</Text>
          </View>
        ) : null}

        <View style={styles.receiptActions}>
          <View style={styles.flexAction}>
            <TactileButton
              label={exportingReceipt ? 'Đang lưu...' : 'Lưu biên lai'}
              variant="secondary"
              size="md"
              fullWidth
              disabled={exportingReceipt}
              leftIcon={<Download size={14} color={COLORS.plumDark} />}
              onPress={async () => {
                if (exportingReceipt) return;
                setExportingReceipt(true);
                try {
                  const pngBase64 = await captureReceiptPngBase64();
                  const res = await exportTransferReceipt({
                    amount: sentVal,
                    recipientName: recipientLabel,
                    recipientStk,
                    recipientBank: recipientBankLabel,
                    sourceLabel,
                    category: s.transferCategory || 'Chuyển khoản',
                    txId: s.lastTransferTxId || undefined,
                    timestamp: receiptTimestamp,
                    note: receiptNoteText,
                    pngBase64,
                  });
                  setReceiptNotice(res.message);
                  if (res.ok && !res.cancelled) {
                    s.triggerSuccessPopup({
                      badge: 'Biên lai giao dịch',
                      tagLeft: '#BiênLai',
                      tagRight: '#ChuyểnTiền',
                      title: 'Đã lưu biên lai giao dịch!',
                      amountText: `${fmtVND(sentVal)} ₫`,
                      detail: res.message,
                    });
                  }
                } catch {
                  setReceiptNotice('Không thể xuất biên lai lúc này. Vui lòng thử lại.');
                } finally {
                  setExportingReceipt(false);
                }
              }}
            />
          </View>
          <View style={styles.flexAction}>
            <TactileButton
              label="Về Trang chủ"
              variant="primary"
              size="md"
              fullWidth
              onPress={() => s.setActiveScreen('05_home')}
              style={s.elevated ? SHADOWS.plumCta : undefined}
            />
          </View>
        </View>
      </View>

      {Platform.OS !== 'web' && Boolean(SvgText) && Boolean(Line) && (
        <View
          pointerEvents="none"
          collapsable={false}
          style={{ position: 'absolute', left: -9999, top: -9999, width: 780, height: 1040, opacity: 0 }}
        >
          <Svg
            ref={receiptSvgRef as any}
            width={780}
            height={1040}
            viewBox="0 0 780 1040"
          >
            <Defs>
              <LinearGradient id="pngHeaderGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor={COLORS.plumDark} />
                <Stop offset="55%" stopColor={COLORS.plumAccent} />
                <Stop offset="100%" stopColor={AURORA_PALETTE.blobs.lavenderMist} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={780} height={1040} fill={COLORS.bgApp} />
            <Rect x={0} y={0} width={780} height={300} fill="url(#pngHeaderGrad)" />
            <SvgText x={390} y={86} textAnchor="middle" fontSize={34} fontWeight="bold" fill={COLORS.white}>
              FinanceFlow
            </SvgText>
            <SvgText x={390} y={128} textAnchor="middle" fontSize={20} fontWeight="600" fill={COLORS.textOnDarkMuted}>
              BIÊN LAI CHUYỂN TIỀN THÀNH CÔNG
            </SvgText>
            <Rect x={48} y={176} width={684} height={800} rx={28} fill={COLORS.white} stroke={COLORS.bgBorderStrong} strokeWidth={2} />
            <SvgText x={390} y={240} textAnchor="middle" fontSize={20} fontWeight="600" fill={COLORS.textMuted}>
              Số tiền đã chuyển
            </SvgText>
            <SvgText x={390} y={304} textAnchor="middle" fontSize={50} fontWeight="bold" fill={COLORS.plumDark}>
              {`-${fmtVND(sentVal)} ₫`}
            </SvgText>
            <Line x1={88} y1={344} x2={692} y2={344} stroke={COLORS.bgBorder} strokeWidth={2} />
            {receiptRows.map(([k, v], idx) => (
              <React.Fragment key={k}>
                <SvgText x={88} y={408 + idx * 74} textAnchor="start" fontSize={20} fontWeight="500" fill={COLORS.textMuted}>
                  {k}
                </SvgText>
                <SvgText x={692} y={408 + idx * 74} textAnchor="end" fontSize={20} fontWeight="bold" fill={COLORS.textPrimary}>
                  {v}
                </SvgText>
              </React.Fragment>
            ))}
            <SvgText x={390} y={942} textAnchor="middle" fontSize={16} fontWeight="500" fill={COLORS.textSubtle}>
              Biên lai điện tử được tạo tự động bởi FinanceFlow
            </SvgText>
          </Svg>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgApp },
  headerRow: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSpacer: { width: 44 },
  whiteBackBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  whiteSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xl,
    paddingBottom: 104,
    justifyContent: 'space-between',
  },
  walletSourceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
  },
  walletSourceChipActive: {
    backgroundColor: COLORS.plumDark,
    borderColor: COLORS.plumDark,
  },
  walletSourceText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumDark },
  walletSourceTextActive: { color: COLORS.white },
  labelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    columnGap: 8,
    rowGap: 4,
    marginBottom: 6,
  },
  stepLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary, flexShrink: 1 },
  balanceHint: { fontSize: 10.5, color: COLORS.textMuted, fontVariant: ['tabular-nums'] },
  stkInputRow: { flexDirection: 'row', gap: SPACING.sm },
  stkInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  checkStkBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.plumDark,
    justifyContent: 'center',
    minWidth: 78,
    alignItems: 'center',
  },
  checkStkText: { fontSize: 12, fontWeight: '600', color: COLORS.white },
  avatarItem: { alignItems: 'center', gap: 6 },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPicked: {
    backgroundColor: COLORS.plumDark,
    borderWidth: 2,
    borderColor: COLORS.plumTintStrong,
  },
  avatarInitials: { fontSize: 12, fontWeight: '700', color: COLORS.plumDark },
  avatarName: { fontSize: 11.5, fontWeight: '500', color: COLORS.textBody },
  verifiedBox: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.greenSoft,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  verifiedName: { fontSize: 12, fontWeight: '700', color: COLORS.green, flex: 1 },
  verifiedStk: { fontSize: 12, fontWeight: '600', color: COLORS.green },
  singleBankPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgPill,
    alignSelf: 'flex-start',
  },
  singleBankText: { fontSize: 11.5, fontWeight: '600', color: COLORS.plumDark },
  noBankBox: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
  },
  noBankText: { fontSize: 11.5, fontWeight: '600', color: COLORS.red },
  errorText: { marginTop: SPACING.sm, fontSize: 11.5, fontWeight: '600', color: COLORS.red },
  hintText: { marginTop: SPACING.sm, fontSize: 11, color: COLORS.textMuted },
  amountSection: {
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.bgBorder,
    alignItems: 'center',
  },
  amountTitle: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted, marginBottom: SPACING.xs },
  bigAmountInput: {
    width: '100%',
    textAlign: 'center',
    fontSize: 30,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs + 2 },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs + 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  catChipBudgeted: {
    backgroundColor: COLORS.bgChip,
    borderColor: COLORS.bgBorderStrong,
  },
  catChipActive: { backgroundColor: COLORS.plumDark, borderColor: COLORS.plumDark },
  catChipText: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary },
  catChipTextActive: { color: COLORS.white },
  budgetDot: {
    width: 5,
    height: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumAccent,
  },
  budgetDotActive: {
    backgroundColor: COLORS.white,
  },
  noteInput: {
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  detailTable: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.bgBorder },
  detailRow: { paddingVertical: SPACING.md, flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.sm },
  hairlineTop: { borderTopWidth: 0.5, borderTopColor: COLORS.bgBorder },
  detailKey: { fontSize: 12.5, color: COLORS.textMuted },
  detailVal: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary },
  railBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
  },
  railBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.plumAccent },
  otpTitle: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  otpSub: { marginTop: SPACING.xs, fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  forgotPinLink: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
  },
  forgotPinText: { fontSize: 11.5, fontWeight: '700', color: COLORS.plumAccent },
  receiptStage: {
    height: 224,
    paddingHorizontal: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  receiptTopBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  successPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlassStrong,
  },
  successPillText: { fontSize: 11, fontWeight: '700', color: COLORS.green },
  receiptSheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    paddingHorizontal: SPACING.xxl,
    paddingTop: SPACING.xl,
    paddingBottom: 104,
    justifyContent: 'space-between',
    zIndex: 20,
  },
  receiptNoticeBox: {
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: COLORS.greenBorder,
    alignItems: 'center',
  },
  receiptNoticeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.green,
    textAlign: 'center',
  },
  receiptActions: { marginTop: 14, flexDirection: 'row', gap: 10 },
  flexAction: { flex: 1 },
});
