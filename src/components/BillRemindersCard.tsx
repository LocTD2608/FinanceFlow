import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Calendar, CheckCircle2, Plus, Receipt, Trash2, X } from 'lucide-react-native';
import { billReminderApi, BillReminderItem } from '../api/billReminder';
import { isMockToken } from '../api/config';
import { WalletItem } from '../api/wallet';
import { COLORS, fmtVND, RADIUS, SHADOWS } from '../constants/theme';
import { dispatchBalanceNotification } from '../services/socketService';
import { useFinanceStore } from '../store/useFinanceStore';
import CalendarDatePickerModal from './CalendarDatePickerModal';
import { MoneyFigure } from './MoneyFigure';
import { PopInView, TactilePressable } from './Motion';
import { ConfirmDialogModal } from './ui/Primitives';

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

interface Props {
  token?: string;
  wallet: WalletItem | null;
  monthStr?: string;
  /** Đổi giá trị để tải lại (vd: khi pull-to-refresh) */
  refreshKey?: number;
  /** Gọi khi số dư ví đã đổi (đã trả hóa đơn) */
  onPaid?: () => void;
  /** Thiếu số dư khi trả hóa đơn: để màn cha mở form nạp tiền */
  onInsufficient?: (wallet: WalletItem, deficitAmount: number) => void;
}

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

// Nhập ngày dạng DD/MM/YYYY -> ISO (12:00 giờ VN để tránh lệch ngày theo múi giờ)
const parseDate = (text: string): string | null => {
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, d, mo, y] = m;
  const date = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), 5, 0, 0));
  return date.getUTCDate() === Number(d) ? date.toISOString() : null;
};

const CYCLES: { id: BillReminderItem['repeatCycle']; label: string }[] = [
  { id: 'monthly', label: 'Hàng tháng' },
  { id: 'weekly', label: 'Hàng tuần' },
  { id: 'none', label: 'Một lần' },
];

const CYCLE_LABEL: Record<BillReminderItem['repeatCycle'], string> = {
  monthly: 'Hàng tháng',
  weekly: 'Hàng tuần',
  none: 'Một lần',
};

/**
 * Danh sách nhắc hóa đơn định kỳ: hiển thị dạng ledger phẳng trên BottomSheet,
 * thêm mới qua Modal pop-up và thông báo thành công bằng pop-up chú cún Snowe.
 */
export default function BillRemindersCard({
  token,
  wallet,
  monthStr,
  refreshKey,
  onPaid,
  onInsufficient,
}: Props) {
  const activeMonth = useMemo(() => {
    if (monthStr && /^\d{4}-\d{2}$/.test(monthStr)) return monthStr;
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }, [monthStr]);

  const [bills, setBills] = useState<BillReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [due, setDue] = useState(() => fmtDate(new Date().toISOString()));
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [cycle, setCycle] = useState<BillReminderItem['repeatCycle']>('monthly');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await billReminderApi.list(token, undefined, activeMonth);
      if (res.success && Array.isArray(res.data)) {
        setBills(res.data);
      } else {
        setBills([]);
      }
    } finally {
      setLoading(false);
    }
  }, [token, activeMonth]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const parsedDueDateObj = useMemo(() => {
    const iso = parseDate(due);
    if (iso) return new Date(iso);
    const [y, m] = activeMonth.split('-').map(Number);
    return new Date(y, m - 1, new Date().getDate(), 12, 0, 0);
  }, [due, activeMonth]);

  const openAddModal = () => {
    setTitle('');
    setAmount('');
    setDue(fmtDate(new Date().toISOString()));
    setCycle('monthly');
    setFormError('');
    setModalOpen(true);
  };

  const handleAdd = async () => {
    const cleanTitle = title.trim();
    const amt = Number(amount.replace(/[^0-9]/g, ''));
    const dueIso = parseDate(due);
    if (!cleanTitle) {
      setFormError('Vui lòng nhập tên hóa đơn.');
      return;
    }
    if (!amt || amt <= 0) {
      setFormError('Vui lòng nhập số tiền hợp lệ.');
      return;
    }
    if (!dueIso) {
      setFormError('Ngày đến hạn phải theo dạng DD/MM/YYYY.');
      return;
    }

    setFormError('');
    setBusy(true);
    const res = await billReminderApi.create(token, {
      title: cleanTitle,
      amount: amt,
      dueDate: dueIso,
      repeatCycle: cycle,
    });
    setBusy(false);

    const offlineFallback = !res.success && (isMockToken(token) || res.code === 'NETWORK_ERROR');
    if (!res.success && !offlineFallback) {
      setFormError(res.message || 'Không thể thêm nhắc hóa đơn.');
      return;
    }

    if (offlineFallback) {
      setBills((prev) => [
        {
          _id: `local_bill_${Date.now()}`,
          title: cleanTitle,
          amount: amt,
          dueDate: dueIso,
          repeatCycle: cycle,
          status: 'pending',
        },
        ...prev,
      ]);
    } else {
      void load();
    }

    setModalOpen(false);
    useFinanceStore.getState().triggerSuccessPopup({
      badge: 'NHẮC HÓA ĐƠN ĐỊNH KỲ',
      tagLeft: CYCLE_LABEL[cycle],
      tagRight: `Hạn ${fmtDate(dueIso)}`,
      title: `Đã thêm nhắc "${cleanTitle}"!`,
      amountText: `${fmtVND(amt)} ₫`,
      detail: 'FinanceFlow sẽ nhắc bạn thanh toán đúng hạn.',
      actionLabel: 'Tuyệt vời',
    });
  };

  const handlePay = async (bill: BillReminderItem) => {
    if (bill.status === 'paid') {
      setConfirmDialog({
        title: 'Thông báo',
        message: 'Hóa đơn tháng này đã được thanh toán rồi.',
        confirmLabel: 'Đã hiểu',
        cancelLabel: '',
        onConfirm: () => setConfirmDialog(null),
      });
      return;
    }
    if (!wallet) {
      setConfirmDialog({
        title: 'Lỗi',
        message: 'Chưa tải được ví.',
        confirmLabel: 'Đã hiểu',
        cancelLabel: '',
        onConfirm: () => setConfirmDialog(null),
      });
      return;
    }
    setBusy(true);
    const res = await billReminderApi.pay(
      token,
      bill._id,
      (wallet._id || wallet.id) as string,
      undefined,
      activeMonth
    );
    setBusy(false);

    const offlineFallback = !res.success && (isMockToken(token) || res.code === 'NETWORK_ERROR');
    if (res.success || offlineFallback) {
      const nextBalance =
        typeof res.data?.newBalance === 'number'
          ? res.data.newBalance
          : Math.max(0, (wallet.balance || 0) - bill.amount);
      dispatchBalanceNotification({
        type: 'expense',
        direction: 'out',
        amount: bill.amount,
        walletName: wallet.name || 'Ví chính',
        newBalance: nextBalance,
        note: `Thanh toán hóa đơn: ${bill.title}`,
      });
      if (offlineFallback) {
        setBills((prev) =>
          prev.map((item) => (item._id === bill._id ? { ...item, status: 'paid' } : item))
        );
      } else {
        void load();
      }
      onPaid?.();
      useFinanceStore.getState().triggerSuccessPopup({
        badge: 'THANH TOÁN HÓA ĐƠN',
        tagLeft: wallet.name || 'Ví chính',
        tagRight: `Tháng ${activeMonth.split('-')[1]}`,
        title: `Đã trả "${bill.title}"!`,
        amountText: `-${fmtVND(bill.amount)} ₫`,
        detail: `Số dư còn lại: ${fmtVND(nextBalance)} ₫`,
        actionLabel: 'Xong',
      });
    } else if (res.code === 'INSUFFICIENT_BALANCE') {
      const missing = res.shortfall ?? bill.amount;
      setConfirmDialog({
        title: 'Số dư không đủ',
        message: `Ví không đủ số dư (còn thiếu ${fmtVND(missing)} ₫). Bạn có muốn nạp thêm vào ví này không?`,
        confirmLabel: 'Nạp thêm',
        cancelLabel: 'Hủy',
        onConfirm: () => {
          setConfirmDialog(null);
          onInsufficient?.(wallet, missing);
        },
      });
    } else {
      setConfirmDialog({
        title: 'Lỗi',
        message: res.message || 'Không thể thanh toán hóa đơn.',
        confirmLabel: 'Đã hiểu',
        cancelLabel: '',
        onConfirm: () => setConfirmDialog(null),
      });
    }
  };

  const handleDelete = (bill: BillReminderItem) => {
    const performDelete = async () => {
      if (bill._id.startsWith('local_bill_')) {
        setBills((prev) => prev.filter((b) => b._id !== bill._id));
        return;
      }
      const res = await billReminderApi.remove(token, bill._id);
      if (res.success) void load();
      else {
        setConfirmDialog({
          title: 'Lỗi',
          message: res.message || 'Không thể xóa.',
          confirmLabel: 'Đã hiểu',
          cancelLabel: '',
          onConfirm: () => setConfirmDialog(null),
        });
      }
    };

    setConfirmDialog({
      title: 'Xóa nhắc hóa đơn',
      message: `Xóa "${bill.title}"?`,
      confirmLabel: 'Xóa',
      cancelLabel: 'Hủy',
      destructive: true,
      onConfirm: () => {
        setConfirmDialog(null);
        void performDelete();
      },
    });
  };

  return (
    <View>
      {/* Flat ledger header matching HomeScreen sections */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Nhắc hóa đơn định kỳ</Text>
          {bills.length > 0 && (
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{bills.length}</Text>
            </View>
          )}
        </View>
        <TactilePressable
          onPress={openAddModal}
          style={styles.addBtnRow}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Thêm nhắc hóa đơn"
        >
          <View style={[styles.miniAddBtn, SHADOWS.activePill]}>
            <Plus size={13} strokeWidth={2.6} color={COLORS.white} />
          </View>
          <Text style={styles.addLinkText}>Thêm</Text>
        </TactilePressable>
      </View>

      {loading && bills.length === 0 ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={COLORS.plumAccent} />
          <Text style={styles.stateText}>Đang tải lịch nhắc hóa đơn...</Text>
        </View>
      ) : !bills.length ? (
        <TactilePressable
          onPress={openAddModal}
          style={styles.emptyRow}
          accessibilityRole="button"
          accessibilityLabel="Thêm hóa đơn định kỳ"
        >
          <View style={styles.emptyIconCircle}>
            <Receipt size={15} strokeWidth={1.9} color={COLORS.plumDark} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.emptyTitle}>Chưa có hóa đơn tháng {activeMonth.split('-')[1]}</Text>
            <Text style={styles.emptySub}>Chạm để thêm tiền điện, nước hoặc thuê bao định kỳ</Text>
          </View>
          <Plus size={16} color={COLORS.plumAccent} />
        </TactilePressable>
      ) : (
        <View>
          {bills.map((b, idx) => {
            const isPaid = b.status === 'paid';
            const isOverdue = !isPaid && new Date(b.dueDate).getTime() < Date.now();
            return (
              <View key={b._id} style={[styles.item, idx > 0 && styles.hairlineTop]}>
                <View style={styles.itemIconCircle}>
                  <Receipt
                    size={16}
                    strokeWidth={1.9}
                    color={isPaid ? COLORS.green : isOverdue ? COLORS.red : COLORS.plumDark}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[styles.itemTitle, isPaid && styles.itemTitlePaid]}>
                    {b.title}
                  </Text>
                  <Text style={[styles.itemSub, isOverdue && { color: COLORS.red }]}>
                    Hạn {fmtDate(b.dueDate)} • {CYCLE_LABEL[b.repeatCycle]}
                    {isOverdue ? ' • Quá hạn' : ''}
                  </Text>
                </View>
                <View style={styles.itemRight}>
                  <MoneyFigure
                    value={fmtVND(b.amount)}
                    unit="₫"
                    fontSize={13.5}
                    color={isPaid ? COLORS.textMuted : COLORS.textPrimary}
                  />
                  <View style={styles.itemActions}>
                    {isPaid ? (
                      <View style={styles.paidBadge}>
                        <CheckCircle2 size={12} color={COLORS.green} />
                        <Text style={styles.paidText}>Đã trả</Text>
                      </View>
                    ) : (
                      <TactilePressable
                        style={styles.payBtn}
                        onPress={() => handlePay(b)}
                        disabled={busy}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        accessibilityRole="button"
                        accessibilityLabel={`Thanh toán ${b.title}`}
                      >
                        <Text style={styles.payText}>Trả</Text>
                      </TactilePressable>
                    )}
                    <TactilePressable
                      onPress={() => handleDelete(b)}
                      style={styles.deleteBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityRole="button"
                      accessibilityLabel={`Xóa ${b.title}`}
                    >
                      <Trash2 size={13} color={COLORS.textMuted} />
                    </TactilePressable>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Modal thêm nhắc hóa đơn */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalOpen(false)} />
          <PopInView style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Thêm nhắc hóa đơn</Text>
              <TactilePressable
                onPress={() => setModalOpen(false)}
                style={styles.modalCloseBtn}
                hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
                accessibilityRole="button"
                accessibilityLabel="Đóng"
              >
                <X size={16} color={COLORS.textSecondary} />
              </TactilePressable>
            </View>

            <Text style={styles.fieldLabel}>Tên hóa đơn</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: Tiền điện, Internet FPT..."
              placeholderTextColor={COLORS.placeholder}
              value={title}
              onChangeText={(v) => {
                setTitle(v);
                if (formError) setFormError('');
              }}
            />

            <Text style={styles.fieldLabel}>Số tiền (₫)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ví dụ: 350000"
              placeholderTextColor={COLORS.placeholder}
              keyboardType="number-pad"
              value={amount}
              onChangeText={(v) => {
                setAmount(v.replace(/[^0-9]/g, ''));
                if (formError) setFormError('');
              }}
            />

            <Text style={styles.fieldLabel}>Ngày đến hạn</Text>
            <View style={styles.dateInputRow}>
              <TextInput
                style={[styles.input, styles.dateTextInput]}
                placeholder="DD/MM/YYYY"
                placeholderTextColor={COLORS.placeholder}
                value={due}
                onChangeText={(v) => {
                  setDue(v);
                  if (formError) setFormError('');
                }}
              />
              <TactilePressable
                style={styles.calendarBtn}
                onPress={() => setCalendarVisible(true)}
                minTouchTarget
                accessibilityRole="button"
                accessibilityLabel="Chọn ngày đến hạn"
              >
                <Calendar size={17} color={COLORS.plumAccent} />
              </TactilePressable>
            </View>

            <Text style={styles.fieldLabel}>Chu kỳ lặp lại</Text>
            <View style={styles.cycleRow}>
              {CYCLES.map((c) => (
                <View key={c.id} style={styles.flexOne}>
                  <TactilePressable
                    style={[styles.chip, cycle === c.id && styles.chipActive]}
                    onPress={() => setCycle(c.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: cycle === c.id }}
                  >
                    <Text style={[styles.chipText, cycle === c.id && styles.chipTextActive]}>
                      {c.label}
                    </Text>
                  </TactilePressable>
                </View>
              ))}
            </View>

            {!!formError && <Text style={styles.errorText}>{formError}</Text>}

            <View style={styles.modalActions}>
              <View style={styles.flexOne}>
                <TactilePressable
                  onPress={() => setModalOpen(false)}
                  style={styles.cancelBtn}
                  accessibilityRole="button"
                >
                  <Text style={styles.cancelBtnText}>Hủy</Text>
                </TactilePressable>
              </View>
              <View style={styles.flexSave}>
                <TactilePressable
                  onPress={() => void handleAdd()}
                  disabled={busy}
                  style={[styles.saveBtn, SHADOWS.activePill, busy && { opacity: 0.6 }]}
                  accessibilityRole="button"
                >
                  <Text style={styles.saveBtnText}>{busy ? 'Đang lưu...' : 'Lưu nhắc nhở'}</Text>
                </TactilePressable>
              </View>
            </View>
          </PopInView>
        </View>
      </Modal>

      <CalendarDatePickerModal
        visible={calendarVisible}
        initialDate={parsedDueDateObj}
        onSelect={(d) => {
          setDue(fmtDate(d.toISOString()));
          setCalendarVisible(false);
        }}
        onClose={() => setCalendarVisible(false)}
      />

      <ConfirmDialogModal
        visible={!!confirmDialog}
        title={confirmDialog?.title ?? ''}
        message={confirmDialog?.message ?? ''}
        confirmLabel={confirmDialog?.confirmLabel}
        cancelLabel={confirmDialog?.cancelLabel}
        destructive={confirmDialog?.destructive}
        onConfirm={() => confirmDialog?.onConfirm()}
        onCancel={() => setConfirmDialog(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.plumDark },
  countPill: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
  },
  countPillText: { fontSize: 11, fontWeight: '700', color: COLORS.plumAccent },
  addBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniAddBtn: {
    width: 22,
    height: 22,
    borderRadius: 11 /* circle */,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLinkText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  stateText: { fontSize: 12, color: COLORS.textSecondary },
  emptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  emptyIconCircle: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.bgChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  emptySub: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 2 },
  hairlineTop: {
    borderTopWidth: 1,
    borderTopColor: COLORS.bgBorder,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
  },
  itemIconCircle: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.bgChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  itemSub: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  itemRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  payBtn: {
    backgroundColor: COLORS.greenSoft,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: RADIUS.pill,
  },
  payText: { color: COLORS.green, fontSize: 11, fontWeight: '700' },
  deleteBtn: {
    width: 24,
    height: 24,
    borderRadius: 12 /* circle */,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitlePaid: { color: COLORS.textMuted, textDecorationLine: 'line-through' },
  paidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.greenSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  paidText: { color: COLORS.green, fontSize: 10.5, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: 20,
    ...SHADOWS.aiCard,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15 /* circle */,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 5,
  },
  input: {
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  dateInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  dateTextInput: { flex: 1, marginBottom: 0 },
  calendarBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cycleRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  flexOne: { flex: 1 },
  flexSave: { flex: 1.4 },
  chip: {
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
  },
  chipActive: { backgroundColor: COLORS.plumDark, borderColor: COLORS.plumDark },
  chipText: { fontSize: 11.5, color: COLORS.textSecondary, fontWeight: '600' },
  chipTextActive: { color: COLORS.white },
  errorText: {
    fontSize: 12,
    color: COLORS.red,
    marginBottom: 10,
    fontWeight: '500',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  saveBtn: {
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.white,
  },
});
