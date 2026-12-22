import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Edit3, Trash2, X } from 'lucide-react-native';
import { resolveAssetUrl } from '../api/upload';
import { COLORS, fmtVND, RADIUS, SPACING } from '../constants/theme';
import { useFinanceStore } from '../store/useFinanceStore';
import type { TransactionItem } from '../types/finance';
import { useKeyboardInset } from '../utils/useKeyboardInset';
import { FieldError } from './FieldError';
import { TactilePressable } from './Motion';
import { TactileButton } from './ui/Primitives';

export const isProtectedTransaction = (
  tx: Pick<TransactionItem, 'backendSource' | 'backendType'>
): boolean =>
  tx.backendSource === 'p2p' ||
  tx.backendSource === 'goal' ||
  ['p2p_out', 'p2p_in', 'transfer_out', 'transfer_in'].includes(tx.backendType || '');

export const TransactionDetailModal: React.FC = () => {
  const s = useFinanceStore();
  const [isEditing, setIsEditing] = useState(false);
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Đồng bộ mở từ editTxModalId (long-press -> "Sửa" trên mọi màn hình)
  useEffect(() => {
    if (!s.editTxModalId) return;
    const targetId = s.editTxModalId;
    s.setField('editTxModalId', null);
    s.openTransactionDetail(targetId, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.editTxModalId]);

  const selectedTx = s.detailTxModalId
    ? s.transactions.find((t) => t.id === s.detailTxModalId) || null
    : null;

  const isVisible = Boolean(selectedTx);
  const { keyboardHeight } = useKeyboardInset(isVisible);

  useEffect(() => {
    if (!selectedTx) {
      setIsEditing(false);
      setConfirmingDelete(false);
      setModalLoading(false);
      setModalError(null);
      return;
    }
    setIsEditing(Boolean(s.detailTxStartInEdit));
    setEditAmount(String(Math.abs(selectedTx.amount)));
    setEditNote(selectedTx.title || '');
    setConfirmingDelete(false);
    setModalLoading(false);
    setModalError(null);
  }, [selectedTx?.id, s.detailTxStartInEdit]);

  const handleClose = () => {
    if (modalLoading) return;
    s.closeTransactionDetail();
  };

  const handleSaveEdit = async () => {
    if (!selectedTx || modalLoading) return;
    const numericAmount = parseInt(editAmount.replace(/[^\d]/g, ''), 10) || 0;
    if (numericAmount <= 0) {
      setModalError('Số tiền phải lớn hơn 0.');
      return;
    }
    setModalLoading(true);
    setModalError(null);
    const res = await s.updateTransactionById(selectedTx.id, {
      amount: numericAmount,
      note: editNote.trim(),
    });
    setModalLoading(false);
    if (!res.success) {
      setModalError(res.message || 'Không thể cập nhật giao dịch.');
      return;
    }
    s.closeTransactionDetail();
  };

  const handleDeleteTx = async () => {
    if (!selectedTx || modalLoading) return;
    setModalLoading(true);
    setModalError(null);
    const res = await s.deleteTransactionById(selectedTx.id);
    setModalLoading(false);
    if (!res.success) {
      setModalError(res.message || 'Không thể xóa giao dịch.');
      setConfirmingDelete(false);
      return;
    }
    s.closeTransactionDetail();
  };

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View
        style={[
          styles.modalBackdrop,
          Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Chi tiết giao dịch</Text>
            <TactilePressable
              onPress={handleClose}
              style={styles.modalCloseBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Đóng chi tiết giao dịch"
            >
              <X size={16} color={COLORS.textSecondary} />
            </TactilePressable>
          </View>

          {selectedTx && (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
            >
              <View style={styles.modalBadgeRow}>
                <View
                  style={[
                    styles.typeBadge,
                    {
                      backgroundColor:
                        selectedTx.amount > 0
                          ? 'rgba(16, 185, 129, 0.12)'
                          : 'rgba(225, 29, 72, 0.10)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.typeBadgeText,
                      { color: selectedTx.amount > 0 ? COLORS.green : COLORS.red },
                    ]}
                  >
                    {selectedTx.amount > 0 ? 'Khoản thu' : 'Khoản chi'}
                  </Text>
                </View>
                <Text style={styles.modalTimeText}>
                  {selectedTx.rawDate
                    ? new Date(selectedTx.rawDate).toLocaleString('vi-VN')
                    : selectedTx.time}
                </Text>
              </View>

              <Text
                style={[
                  styles.modalAmount,
                  { color: selectedTx.amount > 0 ? COLORS.green : COLORS.textPrimary },
                ]}
              >
                {selectedTx.amount > 0 ? '+' : '-'}
                {fmtVND(Math.abs(selectedTx.amount))} {selectedTx.unit}
              </Text>

              <View style={styles.detailBox}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Tiêu đề / Ghi chú</Text>
                  <Text style={styles.detailValue}>{selectedTx.title}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Danh mục</Text>
                  <Text style={styles.detailValue}>{selectedTx.category}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Nguồn tiền</Text>
                  <Text style={styles.detailValue}>{selectedTx.source}</Text>
                </View>
              </View>

              {!!resolveAssetUrl(selectedTx.receiptImageUrl) && (
                <View style={styles.receiptBox}>
                  <Text style={styles.detailLabel}>Ảnh hóa đơn đính kèm</Text>
                  <Image
                    source={{ uri: resolveAssetUrl(selectedTx.receiptImageUrl)! }}
                    style={styles.receiptImage}
                    resizeMode="cover"
                  />
                </View>
              )}

              {isEditing && (
                <View style={styles.editSection}>
                  <Text style={styles.editLabel}>Số tiền mới (₫)</Text>
                  <TextInput
                    value={editAmount}
                    onChangeText={(t) => {
                      setEditAmount(t.replace(/[^\d]/g, ''));
                      if (modalError) setModalError(null);
                    }}
                    keyboardType="numeric"
                    style={[
                      styles.editInput,
                      !!modalError && { borderColor: COLORS.red, borderWidth: 1.5 },
                    ]}
                    placeholder="Nhập số tiền..."
                    placeholderTextColor={COLORS.placeholder}
                  />
                  <FieldError message={modalError} />
                  <Text style={styles.editLabel}>Ghi chú</Text>
                  <TextInput
                    value={editNote}
                    onChangeText={setEditNote}
                    style={styles.editInput}
                    placeholder="Nhập ghi chú..."
                    placeholderTextColor={COLORS.placeholder}
                  />
                </View>
              )}

              {!isEditing && <FieldError message={modalError} />}

              {modalLoading ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="small" color={COLORS.plumDark} />
                  <Text style={styles.loadingText}>Đang xử lý...</Text>
                </View>
              ) : confirmingDelete ? (
                <View style={styles.confirmDeleteBox}>
                  <Text style={styles.confirmDeleteText}>
                    Bạn chắc chắn muốn xóa giao dịch này? Số dư ví sẽ được hoàn tác.
                  </Text>
                  <View style={styles.modalActionRow}>
                    <View style={styles.flexAction}>
                      <TactileButton
                        label="Hủy"
                        variant="secondary"
                        size="md"
                        fullWidth
                        onPress={() => setConfirmingDelete(false)}
                      />
                    </View>
                    <View style={styles.flexAction}>
                      <TactileButton
                        label="Xác nhận xóa"
                        variant="danger"
                        size="md"
                        fullWidth
                        onPress={() => void handleDeleteTx()}
                      />
                    </View>
                  </View>
                </View>
              ) : isEditing ? (
                <View style={styles.modalActionRow}>
                  <View style={styles.flexAction}>
                    <TactileButton
                      label="Hủy sửa"
                      variant="secondary"
                      size="md"
                      fullWidth
                      onPress={() => {
                        setIsEditing(false);
                        setModalError(null);
                      }}
                    />
                  </View>
                  <View style={styles.flexAction}>
                    <TactileButton
                      label="Lưu thay đổi"
                      variant="primary"
                      size="md"
                      fullWidth
                      onPress={() => void handleSaveEdit()}
                    />
                  </View>
                </View>
              ) : isProtectedTransaction(selectedTx) ? (
                <View style={styles.protectedNoteBox}>
                  <Text style={styles.protectedNoteText}>
                    Giao dịch P2P hoặc gắn với Quỹ mục tiêu không hỗ trợ chỉnh sửa hay xóa trực tiếp.
                  </Text>
                </View>
              ) : (
                <View style={styles.modalActionRow}>
                  <View style={styles.flexAction}>
                    <TactileButton
                      label="Chỉnh sửa"
                      variant="secondary"
                      size="md"
                      fullWidth
                      leftIcon={<Edit3 size={14} color={COLORS.plumDark} />}
                      onPress={() => {
                        setIsEditing(true);
                        setModalError(null);
                      }}
                    />
                  </View>
                  <View style={styles.flexAction}>
                    <TactilePressable
                      onPress={() => {
                        setConfirmingDelete(true);
                        setModalError(null);
                      }}
                      style={[styles.modalBtn, styles.modalBtnDangerOutline]}
                      accessibilityRole="button"
                      accessibilityLabel="Xóa giao dịch"
                    >
                      <Trash2 size={14} color={COLORS.red} />
                      <Text style={styles.modalBtnDangerOutlineText}>Xóa giao dịch</Text>
                    </TactilePressable>
                  </View>
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  modalCard: {
    maxHeight: '88%',
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.white,
    padding: SPACING.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
  },
  typeBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  modalTimeText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  modalAmount: {
    fontSize: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  detailBox: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    gap: SPACING.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  detailLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  receiptBox: {
    gap: 6,
  },
  receiptImage: {
    width: '100%',
    height: 180,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
  },
  editSection: {
    gap: SPACING.sm,
    paddingTop: SPACING.xs,
  },
  editLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  editInput: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  loadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: 10,
  },
  loadingText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  confirmDeleteBox: {
    gap: 10,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.redSoft,
  },
  confirmDeleteText: {
    fontSize: 12.5,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  protectedNoteBox: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
  },
  protectedNoteText: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: SPACING.xs,
  },
  flexAction: {
    flex: 1,
  },
  modalBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
  },
  modalBtnDangerOutline: {
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
  },
  modalBtnDangerOutlineText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.red,
  },
});
