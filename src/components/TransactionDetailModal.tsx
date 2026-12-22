import React from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { resolveAssetUrl } from '../api/upload';
import { COLORS, fmtVND, RADIUS, resolveIcon, SHADOWS, SPACING } from '../constants/theme';
import { useFinanceStore } from '../store/useFinanceStore';
import type { TransactionItem } from '../types/finance';
import { MoneyFigure } from './MoneyFigure';
import { PopInView, TactilePressable } from './Motion';

export const isProtectedTransaction = (
  tx: Pick<TransactionItem, 'backendSource' | 'backendType'>
): boolean =>
  tx.backendSource === 'p2p' ||
  tx.backendSource === 'goal' ||
  ['p2p_out', 'p2p_in', 'transfer_out', 'transfer_in'].includes(tx.backendType || '');

function formatReceiptTime(rawDate?: string, fallback?: string): string {
  if (!rawDate) return fallback || '';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return fallback || '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${hh}:${mm} • ${dd}/${mo}/${yyyy}`;
}

export const TransactionDetailModal: React.FC = () => {
  const s = useFinanceStore();

  const selectedTx = s.detailTxModalId
    ? s.transactions.find((t) => t.id === s.detailTxModalId) || null
    : null;

  const isVisible = Boolean(selectedTx);
  const IconComp = selectedTx ? resolveIcon(selectedTx.iconKey) : null;
  const isIncome = Boolean(selectedTx && selectedTx.amount > 0);
  const receiptUrl = selectedTx ? resolveAssetUrl(selectedTx.receiptImageUrl) : null;

  const handleClose = () => {
    s.closeTransactionDetail();
  };

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.modalBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <PopInView duration={220} style={[styles.modalCard, SHADOWS.aiCard]}>
          {selectedTx && (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollBody}
            >
              {/* Centered Receipt Hero */}
              <View style={styles.heroBlock}>
                <View
                  style={[
                    styles.heroIconBadge,
                    { backgroundColor: isIncome ? COLORS.greenSoft : COLORS.plumTint },
                  ]}
                >
                  {IconComp && (
                    <IconComp
                      size={20}
                      strokeWidth={2}
                      color={isIncome ? COLORS.green : COLORS.plumDark}
                    />
                  )}
                </View>

                <Text numberOfLines={2} style={styles.heroTitle}>
                  {selectedTx.title}
                </Text>

                <Text style={styles.heroSub}>
                  {formatReceiptTime(selectedTx.rawDate, selectedTx.time)}
                </Text>

                <View style={styles.heroAmountWrap}>
                  <MoneyFigure
                    sign={isIncome ? '+' : '-'}
                    value={fmtVND(Math.abs(selectedTx.amount))}
                    unit={selectedTx.unit || '₫'}
                    fontSize={28}
                    color={isIncome ? COLORS.green : COLORS.plumDark}
                  />
                </View>
              </View>

              {/* Dashed Receipt Divider */}
              <View style={styles.dashedDivider} />

              {/* Clean Flat Key-Value Ledger */}
              <View style={styles.ledgerBlock}>
                <View style={styles.ledgerRow}>
                  <Text style={styles.ledgerLabel}>Phân loại</Text>
                  <Text
                    style={[
                      styles.ledgerValue,
                      { color: isIncome ? COLORS.green : COLORS.textPrimary },
                    ]}
                  >
                    {isIncome ? 'Khoản thu' : 'Khoản chi'}
                  </Text>
                </View>
                <View style={styles.hairline} />
                <View style={styles.ledgerRow}>
                  <Text style={styles.ledgerLabel}>Danh mục</Text>
                  <Text style={styles.ledgerValue}>{selectedTx.category}</Text>
                </View>
                <View style={styles.hairline} />
                <View style={styles.ledgerRow}>
                  <Text style={styles.ledgerLabel}>Nguồn tiền</Text>
                  <Text style={styles.ledgerValue}>{selectedTx.source}</Text>
                </View>
              </View>

              {!!receiptUrl && (
                <View style={styles.receiptBox}>
                  <Text style={styles.receiptLabel}>Ảnh hóa đơn</Text>
                  <Image
                    source={{ uri: receiptUrl }}
                    style={styles.receiptImage}
                    resizeMode="cover"
                  />
                </View>
              )}

              <TactilePressable
                onPress={handleClose}
                style={styles.doneBtn}
                accessibilityRole="button"
                accessibilityLabel="Đóng chi tiết giao dịch"
              >
                <Text style={styles.doneBtnText}>Đóng</Text>
              </TactilePressable>
            </ScrollView>
          )}
        </PopInView>

        <TactilePressable
          onPress={handleClose}
          style={styles.closeCircleBtn}
          accessibilityRole="button"
          accessibilityLabel="Đóng"
        >
          <X size={18} strokeWidth={2.4} color={COLORS.textPrimary} />
        </TactilePressable>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    maxHeight: '82%',
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.white,
    overflow: 'hidden',
  },
  scrollBody: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xxl,
    paddingBottom: SPACING.xl,
  },
  heroBlock: {
    alignItems: 'center',
  },
  heroIconBadge: {
    width: 46,
    height: 46,
    borderRadius: 23 /* circle */,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    lineHeight: 22,
  },
  heroSub: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  heroAmountWrap: {
    marginTop: SPACING.md,
  },
  dashedDivider: {
    marginVertical: SPACING.lg,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderBottomColor: COLORS.bgBorderStrong,
  },
  ledgerBlock: {
    gap: 0,
  },
  ledgerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    gap: SPACING.md,
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.bgBorder,
  },
  ledgerLabel: {
    fontSize: 12.5,
    color: COLORS.textMuted,
  },
  ledgerValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  receiptBox: {
    marginTop: SPACING.md,
    gap: 6,
  },
  receiptLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  receiptImage: {
    width: '100%',
    height: 170,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
  },
  doneBtn: {
    marginTop: SPACING.lg,
    width: '100%',
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.white,
  },
  closeCircleBtn: {
    marginTop: 14,
    width: 44,
    height: 44,
    borderRadius: 22 /* circle */,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
