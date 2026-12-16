import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Edit3,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveAssetUrl } from '../../api/upload';
import { FieldError } from '../../components/FieldError';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { MoneyFigure } from '../../components/MoneyFigure';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { COLORS, fmtVND, resolveIcon, SHADOWS } from '../../constants/theme';
import { useFinanceStore } from '../../store/useFinanceStore';
import { TransactionItem } from '../../types/finance';
import { getDynamicTxDatePresets } from '../../utils/analyticsBuilder';

const isProtectedTx = (tx: Pick<TransactionItem, 'backendSource' | 'backendType'>): boolean =>
  tx.backendSource === 'p2p' ||
  tx.backendSource === 'goal' ||
  ['p2p_out', 'p2p_in', 'transfer_out', 'transfer_in'].includes(tx.backendType || '');

export const TxHistoryScreen: React.FC = () => {
  const s = useFinanceStore();
  const insets = useSafeAreaInsets();
  const hasScrolledDownRef = useRef(false);

  const [selectedTx, setSelectedTx] = useState<TransactionItem | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const openTxModal = (tx: TransactionItem, startInEditMode = false) => {
    setSelectedTx(tx);
    setIsEditing(startInEditMode);
    setEditAmount(String(Math.abs(tx.amount)));
    setEditNote(tx.title || '');
    setConfirmingDelete(false);
    setModalLoading(false);
    setModalError(null);
  };

  // D4: Mở Modal Chi tiết giao dịch ở chế độ chỉnh sửa khi long-press -> "Sửa"
  useEffect(() => {
    if (!s.editTxModalId) return;
    const target = s.transactions.find((t) => t.id === s.editTxModalId);
    s.setField('editTxModalId', null);
    if (target) {
      openTxModal(target, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.editTxModalId]);

  // D5: Reset cờ multiSelectMode khi unmount hoặc rời màn
  useEffect(() => {
    return () => {
      const st = useFinanceStore.getState();
      if (st.multiSelectMode || st.selectedItemIds.length > 0) {
        st.setField('multiSelectMode', false);
        st.setField('selectedItemIds', []);
      }
    };
  }, []);

  const closeTxModal = () => {
    if (modalLoading) return;
    setSelectedTx(null);
    setIsEditing(false);
    setConfirmingDelete(false);
    setModalError(null);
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
    setSelectedTx(null);
    setIsEditing(false);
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
    setSelectedTx(null);
    setConfirmingDelete(false);
  };

  const datePresets = useMemo(() => {
    const base = getDynamicTxDatePresets();
    const monthKeys = new Map<string, number>();
    s.transactions.forEach((tx) => {
      if (!tx.rawDate) return;
      const d = new Date(tx.rawDate);
      if (!Number.isFinite(d.getTime())) return;
      const label = `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`;
      const sortVal = d.getFullYear() * 12 + d.getMonth();
      monthKeys.set(label, sortVal);
    });
    const sortedTxMonths = Array.from(monthKeys.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label]) => label);
    const merged = new Set<string>([...sortedTxMonths, ...base]);
    return Array.from(merged);
  }, [s.transactions]);
  const categoryOptions = useMemo(() => {
    const set = new Set<string>(['Tất cả']);
    s.budgets.forEach((b) => set.add(b.name));
    s.transactions.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set);
  }, [s.budgets, s.transactions]);

  const walletOptions = useMemo(() => {
    const bankNames = s.bankWallets.map((w) => w.name);
    if (bankNames.length > 0) {
      return ['Tất cả', ...bankNames, 'Tiền mặt'];
    }
    return ['Tất cả', 'Ví ngân hàng', 'Tiền mặt'];
  }, [s.bankWallets]);

  const filteredTx = s.transactions.filter((tx) => {
    // 1. Lọc theo mốc thời gian thật
    let matchDate = true;
    if (s.txDatePreset && s.txDatePreset !== 'Tất cả') {
      if (s.txDatePreset === '7 ngày gần nhất') {
        if (tx.rawDate) {
          const ts = new Date(tx.rawDate).getTime();
          matchDate = Date.now() - ts <= 7 * 24 * 3600 * 1000;
        }
      } else {
        const m = /^Tháng\s+(\d{1,2})\/(\d{4})$/.exec(s.txDatePreset);
        if (m && tx.rawDate) {
          const d = new Date(tx.rawDate);
          matchDate =
            d.getMonth() + 1 === parseInt(m[1], 10) &&
            d.getFullYear() === parseInt(m[2], 10);
        }
      }
    }

    const matchCat = s.txHistoryCategory === 'Tất cả' || tx.category === s.txHistoryCategory;
    const matchWallet =
      s.txHistoryWallet === 'Tất cả' ||
      (s.txHistoryWallet === 'Tiền mặt' &&
        (tx.walletKind === 'cash' || tx.source === 'Tiền mặt')) ||
      (s.txHistoryWallet === 'Ví ngân hàng' && tx.walletKind === 'bank') ||
      tx.source === s.txHistoryWallet;

    const q = s.txHistorySearch.trim().toLowerCase();
    const matchQuery =
      !q ||
      tx.title.toLowerCase().includes(q) ||
      tx.category.toLowerCase().includes(q) ||
      tx.source.toLowerCase().includes(q);
    return matchDate && matchCat && matchWallet && matchQuery;
  });

  const totalIn = filteredTx.filter((t) => t.amount > 0).reduce((acc, t) => acc + t.amount, 0);
  const totalOut = filteredTx
    .filter((t) => t.amount < 0)
    .reduce((acc, t) => acc + Math.abs(t.amount), 0);

  const searchVisible = s.showTxSearchBar || s.txHistorySearch.trim().length > 0;
  const searchRevealAnim = useRef(new Animated.Value(searchVisible ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(searchRevealAnim, {
      toValue: searchVisible ? 1 : 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [searchVisible, searchRevealAnim]);

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />

      {(s.showDateDropdown || s.showCatDropdown) && (
        <Pressable
          onPress={() => {
            s.setField('showDateDropdown', false);
            s.setField('showCatDropdown', false);
          }}
          style={styles.dropdownBackdrop}
        />
      )}

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <View style={styles.navRow}>
          <Pressable
            onPress={() => {
              s.setField('multiSelectMode', false);
              s.setField('selectedItemIds', []);
              s.setActiveScreen('05_home');
            }}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </Pressable>
          <Text style={styles.headerTitle}>Lịch sử giao dịch</Text>
          <View style={{ width: 36 }} />
        </View>

        <View style={styles.dropdownGrid}>
          <View style={{ flex: 1, position: 'relative' }}>
            <Pressable
              onPress={() => {
                s.setField('showDateDropdown', !s.showDateDropdown);
                s.setField('showCatDropdown', false);
              }}
              style={[styles.filterPill, s.elevated && SHADOWS.glassOrb]}
            >
              <View style={styles.filterPillInner}>
                <Calendar size={13} color={COLORS.plumAccent} />
                <Text numberOfLines={1} style={styles.filterPillText}>
                  {s.txDatePreset}
                </Text>
              </View>
              <ChevronDown size={13} color={COLORS.textSecondary} />
            </Pressable>

            {s.showDateDropdown && (
              <View style={[styles.dropdownMenu, { left: 0, maxHeight: 230 }, SHADOWS.aiCard]}>
                <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                  {datePresets.map((preset) => {
                    const active = s.txDatePreset === preset;
                    return (
                      <Pressable
                        key={preset}
                        onPress={() => {
                          s.setField('txDatePreset', preset);
                          s.setField('showDateDropdown', false);
                        }}
                        style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                      >
                        <Text
                          style={[styles.dropdownText, active && styles.dropdownTextActive]}
                        >
                          {preset}
                        </Text>
                        {active && <Check size={13} color={COLORS.white} />}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>

          <View style={{ flex: 1, position: 'relative' }}>
            <Pressable
              onPress={() => {
                s.setField('showCatDropdown', !s.showCatDropdown);
                s.setField('showDateDropdown', false);
              }}
              style={[styles.filterPill, s.elevated && SHADOWS.glassOrb]}
            >
              <Text numberOfLines={1} style={styles.filterPillText}>
                {s.txHistoryCategory === 'Tất cả' ? 'Tất cả danh mục' : s.txHistoryCategory}
              </Text>
              <ChevronDown size={13} color={COLORS.textSecondary} />
            </Pressable>

            {s.showCatDropdown && (
              <View style={[styles.dropdownMenu, { right: 0, maxHeight: 260 }, SHADOWS.aiCard]}>
                <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                  {categoryOptions.map((cat) => {
                    const active = s.txHistoryCategory === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => {
                          s.setField('txHistoryCategory', cat);
                          s.setField('showCatDropdown', false);
                        }}
                        style={[styles.dropdownItem, active && styles.dropdownItemActive]}
                      >
                        <Text
                          style={[styles.dropdownText, active && styles.dropdownTextActive]}
                        >
                          {cat === 'Tất cả' ? 'Tất cả danh mục' : cat}
                        </Text>
                        {active && <Check size={13} color={COLORS.white} />}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>
        </View>

        <Animated.View
          pointerEvents={searchVisible ? 'auto' : 'none'}
          style={{
            overflow: 'hidden',
            maxHeight: searchRevealAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 54] }),
            marginTop: searchRevealAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 10] }),
            opacity: searchRevealAnim,
            transform: [
              {
                translateY: searchRevealAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-8, 0],
                }),
              },
            ],
          }}
        >
          <View style={[styles.searchBar, { marginTop: 0 }, s.elevated && SHADOWS.glassOrb]}>
            <Search size={14} color={COLORS.textMuted} />
            <TextInput
              value={s.txHistorySearch}
              onChangeText={(t) => s.setField('txHistorySearch', t)}
              placeholder="Tìm nội dung giao dịch..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
            />
            {!!s.txHistorySearch && (
              <Pressable onPress={() => s.setField('txHistorySearch', '')}>
                <X size={13} color={COLORS.textMuted} />
              </Pressable>
            )}
          </View>
        </Animated.View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.walletChipRow}
        >
          {walletOptions.map((src) => {
            const active = s.txHistoryWallet === src;
            return (
              <Pressable
                key={src}
                onPress={() => s.setField('txHistoryWallet', src)}
                style={[styles.walletChip, active && styles.walletChipActive]}
              >
                <Text style={[styles.walletChipText, active && styles.walletChipTextActive]}>
                  {src === 'Tất cả' ? 'Tất cả nguồn tiền' : src}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        onScrollDelta={(delta, scrollTop) => {
          if (scrollTop <= 8) {
            hasScrolledDownRef.current = false;
            if (!s.showTxSearchBar) {
              s.setField('showTxSearchBar', true);
            }
            return;
          }
          if (delta > 8 && scrollTop > 28) {
            hasScrolledDownRef.current = true;
            if (!s.txHistorySearch.trim() && s.showTxSearchBar) {
              s.setField('showTxSearchBar', false);
            }
          } else if (delta < -8 && hasScrolledDownRef.current) {
            if (!s.showTxSearchBar) {
              s.setField('showTxSearchBar', true);
            }
          }
        }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 112 }}
      >
        {s.multiSelectMode && (
          <View style={styles.multiActionBar}>
            <Text style={styles.multiCountText}>
              Đã chọn {s.selectedItemIds.length} giao dịch
            </Text>
            <View style={styles.multiBtnRow}>
              <Pressable
                disabled={s.selectedItemIds.length === 0}
                onPress={() => s.bulkDeleteSelected('expense')}
                style={[
                  styles.bulkDeleteBtn,
                  s.selectedItemIds.length === 0 && { opacity: 0.45 },
                ]}
              >
                <Text style={styles.bulkDeleteText}>
                  Xóa ({s.selectedItemIds.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  s.setField('multiSelectMode', false);
                  s.setField('selectedItemIds', []);
                }}
                style={styles.multiDoneBtn}
              >
                <Text style={styles.multiDoneText}>Xong</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.summaryLabel}>Tổng thu bộ lọc</Text>
            <MoneyFigure sign="+" value={fmtVND(totalIn)} unit="₫" fontSize={15} color={COLORS.green} />
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.summaryLabel}>Tổng chi bộ lọc</Text>
            <MoneyFigure sign="-" value={fmtVND(totalOut)} unit="₫" fontSize={15} />
          </View>
        </View>

        {filteredTx.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>Không có giao dịch nào khớp với bộ lọc hiện tại.</Text>
          </View>
        ) : (
          filteredTx.map((tx, idx) => {
            const IconComp = resolveIcon(tx.iconKey);
            const isPos = tx.amount > 0;
            const isChecked = s.selectedItemIds.includes(tx.id);
            return (
              <Pressable
                key={tx.id}
                onPress={() => {
                  if (s.multiSelectMode) {
                    s.toggleMultiSelectId(tx.id);
                    return;
                  }
                  openTxModal(tx);
                }}
                onLongPress={() => {
                  if (s.multiSelectMode) {
                    s.toggleMultiSelectId(tx.id);
                    return;
                  }
                  s.setField('contextMenuItem', {
                    id: tx.id,
                    kind: 'expense',
                    title: tx.title,
                    subtitle: `${tx.category} • ${tx.source}`,
                    amount: Math.abs(tx.amount),
                    isNegative: !isPos,
                    isProtected: isProtectedTx(tx),
                    iconKey: tx.iconKey,
                    iconBg: COLORS.bgSoft,
                    iconColor: COLORS.plumDark,
                  });
                }}
                style={[styles.txRow, idx > 0 && styles.hairlineTop]}
              >
                <View style={styles.txLeft}>
                  {s.multiSelectMode && (
                    <View style={{ marginRight: 2 }}>
                      {isChecked ? (
                        <CheckCircle2 size={18} color={COLORS.plumAccent} />
                      ) : (
                        <Circle size={18} color={COLORS.placeholder} />
                      )}
                    </View>
                  )}
                  <View style={styles.txIcon}>
                    <IconComp size={16} strokeWidth={1.9} color={COLORS.plumDark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.txTitle}>
                      {tx.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.txSub}>
                      {tx.category} • {tx.source}
                    </Text>
                    <Text style={styles.txTime}>{tx.time}</Text>
                  </View>
                </View>

                <MoneyFigure
                  sign={isPos ? '+' : '-'}
                  value={fmtVND(tx.amount)}
                  unit={tx.unit}
                  fontSize={14}
                  color={isPos ? COLORS.green : COLORS.textPrimary}
                />
              </Pressable>
            );
          })
        )}
      </ScrollableBottomSheet>

      <Modal
        visible={!!selectedTx}
        transparent
        animationType="fade"
        onRequestClose={closeTxModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chi tiết giao dịch</Text>
              <Pressable onPress={closeTxModal} style={styles.modalCloseBtn}>
                <X size={16} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            {selectedTx && (
              <ScrollView
                showsVerticalScrollIndicator={false}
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
                      style={[styles.editInput, !!modalError && { borderColor: COLORS.red, borderWidth: 1.5 }]}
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
                      <Pressable
                        onPress={() => setConfirmingDelete(false)}
                        style={[styles.modalBtn, styles.modalBtnSecondary]}
                      >
                        <Text style={styles.modalBtnSecondaryText}>Hủy</Text>
                      </Pressable>
                      <Pressable
                        onPress={handleDeleteTx}
                        style={[styles.modalBtn, styles.modalBtnDanger]}
                      >
                        <Text style={styles.modalBtnPrimaryText}>Xác nhận xóa</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : isEditing ? (
                  <View style={styles.modalActionRow}>
                    <Pressable
                      onPress={() => {
                        setIsEditing(false);
                        setModalError(null);
                      }}
                      style={[styles.modalBtn, styles.modalBtnSecondary]}
                    >
                      <Text style={styles.modalBtnSecondaryText}>Hủy sửa</Text>
                    </Pressable>
                    <Pressable
                      onPress={handleSaveEdit}
                      style={[styles.modalBtn, styles.modalBtnPrimary]}
                    >
                      <Text style={styles.modalBtnPrimaryText}>Lưu thay đổi</Text>
                    </Pressable>
                  </View>
                ) : isProtectedTx(selectedTx) ? (
                  <View style={styles.protectedNoteBox}>
                    <Text style={styles.protectedNoteText}>
                      Giao dịch P2P hoặc gắn với Quỹ mục tiêu không hỗ trợ chỉnh sửa hay xóa trực tiếp.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.modalActionRow}>
                    <Pressable
                      onPress={() => {
                        setIsEditing(true);
                        setModalError(null);
                      }}
                      style={[styles.modalBtn, styles.modalBtnSecondary]}
                    >
                      <Edit3 size={14} color={COLORS.plumDark} />
                      <Text style={styles.modalBtnSecondaryText}>Chỉnh sửa</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setConfirmingDelete(true);
                        setModalError(null);
                      }}
                      style={[styles.modalBtn, styles.modalBtnDangerOutline]}
                    >
                      <Trash2 size={14} color={COLORS.red} />
                      <Text style={styles.modalBtnDangerOutlineText}>Xóa giao dịch</Text>
                    </Pressable>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgApp,
  },
  dropdownBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 15,
    backgroundColor: 'transparent',
  },
  multiActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderRadius: 14,
    backgroundColor: COLORS.bgChip,
  },
  multiCountText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  multiBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bulkDeleteBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: COLORS.redSoft,
  },
  bulkDeleteText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.red,
  },
  multiDoneBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: COLORS.plumDark,
  },
  multiDoneText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  protectedNoteBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorder,
  },
  protectedNoteText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 20,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  orbBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  dropdownGrid: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8,
    zIndex: 30,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.88)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  filterPillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  filterPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.plumDark,
    flexShrink: 1,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 40,
    width: 185,
    padding: 6,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    zIndex: 50,
    gap: 2,
  },
  dropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownItemActive: {
    backgroundColor: COLORS.plumDark,
  },
  dropdownText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  dropdownTextActive: {
    color: COLORS.white,
  },
  searchBar: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  walletChipRow: {
    marginTop: 10,
    gap: 6,
  },
  walletChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  walletChipActive: {
    backgroundColor: COLORS.plumDark,
  },
  walletChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  walletChipTextActive: {
    color: COLORS.white,
  },
  summaryRow: {
    paddingBottom: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.bgBorder,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginBottom: 2,
  },
  emptyWrap: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
  },
  txRow: {
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  hairlineTop: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorder,
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  txSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  txTime: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    maxHeight: '85%',
    borderRadius: 24,
    backgroundColor: COLORS.white,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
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
    padding: 12,
    borderRadius: 16,
    backgroundColor: COLORS.bgSoft,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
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
    borderRadius: 14,
    backgroundColor: COLORS.bgSoft,
  },
  editSection: {
    gap: 8,
    paddingTop: 4,
  },
  editLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  editInput: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.bgBorderStrong,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  modalErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.red,
  },
  loadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  loadingText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  confirmDeleteBox: {
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(225, 29, 72, 0.06)',
  },
  confirmDeleteText: {
    fontSize: 12.5,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
  modalBtnPrimary: {
    backgroundColor: COLORS.plumDark,
  },
  modalBtnPrimaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.white,
  },
  modalBtnSecondary: {
    backgroundColor: COLORS.bgSoft,
  },
  modalBtnSecondaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.plumDark,
  },
  modalBtnDanger: {
    backgroundColor: COLORS.red,
  },
  modalBtnDangerOutline: {
    backgroundColor: 'rgba(225, 29, 72, 0.08)',
  },
  modalBtnDangerOutlineText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.red,
  },
});
