import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  EyeOff,
  Pencil,
  Trash2,
  X,
} from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { FLOW_DIRECTORY } from '../constants/seedData';
import { AURORA_PALETTE, COLORS, fmtVND, RADIUS, resolveIcon, SHADOWS } from '../constants/theme';
import { useFinanceStore } from '../store/useFinanceStore';
import { useKeyboardInset } from '../utils/useKeyboardInset';
import { OnigiriStageEffects, SnoweMascot } from './Mascots';
import { FieldError } from './FieldError';
import { MoneyFigure } from './MoneyFigure';
import { PopInView } from './Motion';

export const AppPopups: React.FC = () => {
  const s = useFinanceStore();
  const { keyboardHeight } = useKeyboardInset(Boolean(s.editingListItem || s.showAddContactModal));
  const androidKbPadding =
    Platform.OS === 'android' && keyboardHeight > 0 ? { paddingBottom: keyboardHeight } : undefined;

  return (
    <>
      {/* Popup 1: Mandatory Category / Note Validation Warning */}
      <Modal
        visible={!!s.validationPopup}
        transparent
        animationType="fade"
        onRequestClose={() => s.setField('validationPopup', null)}
      >
        <Pressable style={styles.overlay} onPress={() => s.setField('validationPopup', null)}>
          <PopInView style={[styles.dialogCard, SHADOWS.aiCard]}>
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View style={styles.dialogBody}>
                <View style={styles.alertCircle}>
                  <AlertCircle size={20} color={COLORS.red} />
                </View>
                <Text style={styles.dialogTitle}>{s.validationPopup?.title}</Text>
                <Text style={styles.dialogMsg}>{s.validationPopup?.message}</Text>
              </View>
              <Pressable
                style={styles.dialogSingleBtn}
                onPress={() => s.setField('validationPopup', null)}
              >
                <Text style={styles.dialogConfirmText}>Đã hiểu</Text>
              </Pressable>
            </Pressable>
          </PopInView>
        </Pressable>
      </Modal>

      {/* Popup 2: Savings Goal Reached 100% */}
      <Modal
        visible={!!s.goalCompletionPopup}
        transparent
        animationType="fade"
        onRequestClose={() => s.setField('goalCompletionPopup', null)}
      >
        <View style={styles.overlay}>
          <PopInView style={[styles.archCard, SHADOWS.aiCard]}>
            <View style={styles.archHeader}>
              <Svg
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                style={StyleSheet.absoluteFill}
              >
                <Defs>
                  <LinearGradient id="archGoalComplete" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor={AURORA_PALETTE.blobs.lilacPearl} />
                    <Stop offset="100%" stopColor={AURORA_PALETTE.backdropGradient[1]} />
                  </LinearGradient>
                </Defs>
                <Rect x={0} y={0} width="100%" height="100%" fill="url(#archGoalComplete)" />
              </Svg>
              <OnigiriStageEffects burst />
              <View style={styles.badgeGreen}>
                <Text style={styles.badgeGreenText}>Chạm mốc 100% mục tiêu</Text>
              </View>
              <View style={styles.mascotStageOffset}>
                <SnoweMascot />
              </View>
            </View>

            <View style={styles.archContent}>
              <Text style={styles.archTitle}>
                Hoàn thành "{s.goalCompletionPopup?.goalName}"!
              </Text>
              <Text style={styles.archAmount}>
                {fmtVND(s.goalCompletionPopup?.current || 0)} ₫
              </Text>
              <Text style={styles.archDesc}>
                Bạn muốn giải ngân toàn bộ số tiền về Ví tiền ảo hay nâng hạn mức để tiếp tục tích
                lũy?
              </Text>

              <View style={{ gap: 8, marginTop: 16 }}>
                <Pressable
                  onPress={s.disburseCompletedGoal}
                  style={[styles.primaryBtn, s.elevated && SHADOWS.plumCta]}
                >
                  <Text style={styles.primaryBtnText}>Giải ngân về Ví tiền ảo</Text>
                </Pressable>
                <Pressable onPress={() => void s.extendCompletedGoal()} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Nâng hạn mức tiếp tục tích lũy</Text>
                </Pressable>
              </View>
            </View>
          </PopInView>
        </View>
      </Modal>

      {/* Popup 3: Early Savings Withdrawal Confirmation */}
      <Modal
        visible={!!s.goalWithdrawConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => s.setField('goalWithdrawConfirm', null)}
      >
        <Pressable style={styles.overlay} onPress={() => s.setField('goalWithdrawConfirm', null)}>
          <PopInView style={[styles.archCard, SHADOWS.aiCard]}>
            <Pressable onPress={(e) => e.stopPropagation()} style={{ width: '100%' }}>
              <View style={styles.archHeader}>
                <Svg
                  width="100%"
                  height="100%"
                  preserveAspectRatio="none"
                  style={StyleSheet.absoluteFill}
                >
                  <Defs>
                    <LinearGradient id="archWithdraw" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0%" stopColor={COLORS.amberSoft} />
                      <Stop offset="100%" stopColor={COLORS.surfaceSubtle} />
                    </LinearGradient>
                  </Defs>
                  <Rect x={0} y={0} width="100%" height="100%" fill="url(#archWithdraw)" />
                </Svg>
                <OnigiriStageEffects burst={false} />
                <View style={styles.badgeWhite}>
                  <Text style={[styles.badgeWhiteText, { color: COLORS.amber }]}>
                    Xác nhận rút quỹ sớm
                  </Text>
                </View>
                <View style={styles.mascotStageOffset}>
                  <SnoweMascot />
                </View>
              </View>

              <View style={styles.archContent}>
                <Text style={styles.archTitle}>Quỹ chưa đạt đủ mục tiêu</Text>
                <Text style={styles.archDesc}>
                  Quỹ <Text style={{ fontWeight: '700' }}>{s.goalWithdrawConfirm?.goalName}</Text> mới
                  đạt {fmtVND(s.goalWithdrawConfirm?.current || 0)} /{' '}
                  {fmtVND(s.goalWithdrawConfirm?.target || 0)} ₫. Bạn có chắc chắn muốn rút{' '}
                  <Text style={{ fontWeight: '700' }}>
                    {fmtVND(s.goalWithdrawConfirm?.amount || 0)} ₫
                  </Text>{' '}
                  về Ví tiền ảo?
                </Text>

                <View style={styles.twoColRow}>
                  <Pressable
                    onPress={() => s.setField('goalWithdrawConfirm', null)}
                    style={[styles.secondaryBtn, { flex: 1 }]}
                  >
                    <Text style={styles.secondaryBtnText}>Giữ lại quỹ</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      const targetGoal =
                        s.goals.find((g) => g.id === s.goalWithdrawConfirm?.goalId) || s.goals[0];
                      if (targetGoal && s.goalWithdrawConfirm) {
                        s.executeGoalTransaction(
                          targetGoal,
                          'withdraw',
                          s.goalWithdrawConfirm.amount,
                          true
                        );
                      }
                    }}
                    style={[styles.primaryBtn, { flex: 1 }, s.elevated && SHADOWS.plumCta]}
                  >
                    <Text style={styles.primaryBtnText}>Đồng ý rút</Text>
                  </Pressable>
                </View>
              </View>
            </Pressable>
          </PopInView>

          <Pressable
            onPress={() => s.setField('goalWithdrawConfirm', null)}
            style={styles.closeCircleBtn}
          >
            <X size={18} strokeWidth={2.4} color={COLORS.textPrimary} />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Popup 4: Spotlight Arch Success Pop-up */}
      <Modal
        visible={!!s.successPopup}
        transparent
        animationType="fade"
        onRequestClose={() => s.setField('successPopup', null)}
      >
        <Pressable style={styles.overlay} onPress={() => s.setField('successPopup', null)}>
          <PopInView style={[styles.archCard, SHADOWS.aiCard]}>
            <Pressable onPress={(e) => e.stopPropagation()} style={{ width: '100%' }}>
              <View style={styles.archHeader}>
                <Svg
                  width="100%"
                  height="100%"
                  preserveAspectRatio="none"
                  style={StyleSheet.absoluteFill}
                >
                  <Defs>
                    <LinearGradient id="archSuccess" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0%" stopColor={AURORA_PALETTE.blobs.lilacPearl} />
                      <Stop offset="100%" stopColor={AURORA_PALETTE.backdropGradient[1]} />
                    </LinearGradient>
                  </Defs>
                  <Rect x={0} y={0} width="100%" height="100%" fill="url(#archSuccess)" />
                </Svg>
                <OnigiriStageEffects burst />
                <View style={styles.badgeWhite}>
                  <Text style={styles.badgeWhiteText}>{s.successPopup?.badge}</Text>
                </View>
                <View style={styles.mascotStageOffset}>
                  <SnoweMascot />
                </View>
              </View>

              <View style={styles.archContent}>
                <View style={styles.tagRow}>
                  <View style={styles.tagLeft}>
                    <Text style={styles.tagLeftText}>{s.successPopup?.tagLeft}</Text>
                  </View>
                  <View style={styles.tagRight}>
                    <Text style={styles.tagRightText}>{s.successPopup?.tagRight}</Text>
                  </View>
                </View>

                <Text style={styles.archTitle}>{s.successPopup?.title}</Text>

                {!!s.successPopup?.amountText && (
                  <Text style={styles.archAmount}>{s.successPopup.amountText}</Text>
                )}

                {!!s.successPopup?.detail && (
                  <Text style={styles.archDesc}>{s.successPopup.detail}</Text>
                )}

                <Pressable
                  onPress={() => s.setField('successPopup', null)}
                  style={[styles.primaryBtn, { marginTop: 18 }, s.elevated && SHADOWS.plumCta]}
                >
                  <Text style={styles.primaryBtnText}>Hoàn tất</Text>
                </Pressable>

                {!!s.successPopup?.actionLabel && !!s.successPopup?.onAction && (
                  <Pressable
                    onPress={() => {
                      const fn = s.successPopup?.onAction;
                      s.setField('successPopup', null);
                      fn?.();
                    }}
                    style={styles.actionLinkBtn}
                  >
                    <Text style={styles.actionLinkText}>{s.successPopup.actionLabel}</Text>
                    <ChevronRight size={14} color={COLORS.plumAccent} />
                  </Pressable>
                )}
              </View>
            </Pressable>
          </PopInView>

          <Pressable
            onPress={() => s.setField('successPopup', null)}
            style={styles.closeCircleBtn}
          >
            <X size={18} strokeWidth={2.4} color={COLORS.textPrimary} />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Popup 5: Long-press Floating Action Menu */}
      <Modal
        visible={!!s.contextMenuItem}
        transparent
        animationType="fade"
        onRequestClose={() => s.setField('contextMenuItem', null)}
      >
        <Pressable
          style={[styles.overlay, { justifyContent: 'center', alignItems: 'stretch', padding: 20 }]}
          onPress={() => s.setField('contextMenuItem', null)}
        >
          {s.contextMenuItem && (() => {
            const item = s.contextMenuItem;
            const CtxIcon = resolveIcon(item.iconKey);
            return (
              <PopInView duration={220}>
                <Pressable onPress={(e) => e.stopPropagation()} style={{ gap: 10 }}>
                  <View style={[styles.ctxPreviewCard, SHADOWS.aiCard]}>
                    <View style={styles.ctxPreviewLeft}>
                      <View style={[styles.ctxIconCircle, { backgroundColor: item.iconBg }]}>
                        <CtxIcon size={18} strokeWidth={2} color={item.iconColor} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={styles.ctxTitle}>
                          {item.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.ctxSub}>
                          {item.subtitle}
                        </Text>
                      </View>
                    </View>
                    {item.kind !== 'notif' && item.kind !== 'contact' && (
                      <MoneyFigure
                        sign={item.isNegative ? '-' : ''}
                        value={fmtVND(item.amount)}
                        unit="₫"
                        fontSize={14.5}
                      />
                    )}
                  </View>

                  <View style={[styles.ctxMenuBox, SHADOWS.aiCard]}>
                    {item.kind === 'notif' ? (
                      <>
                        <Pressable
                          onPress={() => {
                            s.setField('hiddenNotifIds', [...s.hiddenNotifIds, item.id]);
                            s.setField('contextMenuItem', null);
                          }}
                          style={styles.ctxMenuItem}
                        >
                          <EyeOff size={17} strokeWidth={1.9} color={COLORS.plumDark} />
                          <Text style={styles.ctxMenuText}>Ẩn</Text>
                        </Pressable>
                        <View style={styles.menuDivider} />
                      </>
                    ) : !item.isProtected ? (
                      <>
                        <Pressable
                          onPress={() => {
                            if (item.kind === 'expense') {
                              s.setField('editTxModalId', item.id);
                              s.setField('contextMenuItem', null);
                              return;
                            }
                            s.setField('editingListItem', {
                              id: item.id,
                              kind: item.kind,
                              title: item.title,
                              stk: item.stk || '',
                              tag: item.tag || 'Bạn bè',
                              deadline: item.deadline || '12/2027',
                              amount: String(
                                item.kind === 'budget' || item.kind === 'goal'
                                  ? item.limitAmount || item.amount
                                  : item.amount
                              ),
                            });
                            s.setField('contextMenuItem', null);
                          }}
                          style={styles.ctxMenuItem}
                        >
                          <Pencil size={17} strokeWidth={1.9} color={COLORS.plumDark} />
                          <Text style={styles.ctxMenuText}>Sửa</Text>
                        </Pressable>
                        <View style={styles.menuDivider} />
                      </>
                    ) : null}

                    <Pressable
                      onPress={() => {
                        if (item.kind === 'notif') {
                          s.setField('notifMultiSelect', true);
                          s.setField('selectedNotifIds', [item.id]);
                        } else {
                          s.setField('multiSelectMode', true);
                          s.setField('selectedItemIds', [item.id]);
                        }
                        s.setField('contextMenuItem', null);
                      }}
                      style={styles.ctxMenuItem}
                    >
                      <CheckCircle2 size={17} strokeWidth={1.9} color={COLORS.plumDark} />
                      <Text style={styles.ctxMenuText}>Chọn nhiều</Text>
                    </Pressable>

                    {!item.isProtected && (
                      <>
                        <View style={styles.menuDivider} />
                        <Pressable
                          onPress={() => s.deleteContextTarget(item)}
                          style={styles.ctxMenuItem}
                        >
                          <Trash2 size={17} strokeWidth={1.9} color={COLORS.red} />
                          <Text style={[styles.ctxMenuText, { color: COLORS.red }]}>Xóa</Text>
                        </Pressable>
                      </>
                    )}
                  </View>
                </Pressable>
              </PopInView>
            );
          })()}
        </Pressable>
      </Modal>

      {/* Popup 6: Quick Edit Modal */}
      <Modal
        visible={!!s.editingListItem}
        transparent
        animationType="fade"
        onRequestClose={() => s.setField('editingListItem', null)}
      >
        <Pressable
          style={[styles.overlay, androidKbPadding]}
          onPress={() => s.setField('editingListItem', null)}
        >
          {s.editingListItem && (
            <PopInView style={[styles.editModalCard, SHADOWS.aiCard]}>
              <Pressable onPress={(e) => e.stopPropagation()} style={{ gap: 14 }}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalHeaderTitle}>
                    {s.editingListItem.kind === 'contact'
                      ? 'Sửa người chuyển nhanh'
                      : s.editingListItem.kind === 'goal'
                        ? 'Sửa mục tiêu tích lũy'
                        : s.editingListItem.kind === 'budget'
                          ? 'Sửa danh mục'
                          : 'Sửa khoản chi'}
                  </Text>
                  <Pressable
                    onPress={() => s.setField('editingListItem', null)}
                    hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
                    style={styles.modalCloseSmall}
                  >
                    <X size={15} color={COLORS.textSecondary} />
                  </Pressable>
                </View>

                <View style={{ gap: 12 }}>
                  <View>
                    <Text style={styles.fieldLabel}>
                      {s.editingListItem.kind === 'contact' ? 'Tên gợi nhớ' : 'Tên hiển thị'}
                    </Text>
                    <TextInput
                      value={s.editingListItem.title}
                      onChangeText={(text) =>
                        s.setField('editingListItem', { ...s.editingListItem!, title: text })
                      }
                      style={styles.softInput}
                    />
                  </View>

                  {s.editingListItem.kind === 'contact' ? (
                    <>
                      <View>
                        <Text style={styles.fieldLabel}>Số tài khoản (STK)</Text>
                        <TextInput
                          value={s.editingListItem.stk || ''}
                          onChangeText={(text) =>
                            s.setField('editingListItem', { ...s.editingListItem!, stk: text })
                          }
                          style={styles.softInput}
                        />
                      </View>
                      <View>
                        <Text style={styles.fieldLabel}>Ghi chú quan hệ</Text>
                        <TextInput
                          value={s.editingListItem.tag || ''}
                          onChangeText={(text) =>
                            s.setField('editingListItem', { ...s.editingListItem!, tag: text })
                          }
                          style={styles.softInput}
                        />
                      </View>
                    </>
                  ) : (
                    <View>
                      <Text style={styles.fieldLabel}>
                        {s.editingListItem.kind === 'goal'
                          ? 'Số tiền mục tiêu (₫)'
                          : s.editingListItem.kind === 'budget'
                            ? 'Hạn mức chi tiêu (₫)'
                            : 'Số tiền khoản chi (₫)'}
                      </Text>
                      <TextInput
                        keyboardType="numeric"
                        value={s.editingListItem.amount}
                        onChangeText={(text) =>
                          s.setField('editingListItem', {
                            ...s.editingListItem!,
                            amount: text.replace(/[^\d]/g, ''),
                          })
                        }
                        style={styles.softInput}
                      />
                    </View>
                  )}

                  {s.editingListItem.kind === 'goal' && (
                    <View>
                      <Text style={styles.fieldLabel}>Ngày tới hạn (MM/YYYY)</Text>
                      <TextInput
                        value={s.editingListItem.deadline || ''}
                        placeholder="12/2027"
                        onChangeText={(text) =>
                          s.setField('editingListItem', { ...s.editingListItem!, deadline: text })
                        }
                        style={styles.softInput}
                      />
                    </View>
                  )}
                </View>

                <View style={styles.twoColRow}>
                  <Pressable
                    onPress={() => s.setField('editingListItem', null)}
                    style={[styles.secondaryBtn, { flex: 1 }]}
                  >
                    <Text style={styles.secondaryBtnText}>Hủy</Text>
                  </Pressable>
                  <Pressable
                    onPress={s.saveEditedListItem}
                    style={[styles.primaryBtn, { flex: 1 }, s.elevated && SHADOWS.plumCta]}
                  >
                    <Text style={styles.primaryBtnText}>Lưu thay đổi</Text>
                  </Pressable>
                </View>
              </Pressable>
            </PopInView>
          )}
        </Pressable>
      </Modal>

      {/* Popup 7: Minimal Text-Only Confirmation Dialog */}
      <Modal
        visible={!!s.textConfirmModal}
        transparent
        animationType="fade"
        onRequestClose={() => s.setField('textConfirmModal', null)}
      >
        <Pressable style={styles.overlay} onPress={() => s.setField('textConfirmModal', null)}>
          <PopInView duration={220} style={[styles.dialogCard, SHADOWS.aiCard]}>
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View style={styles.dialogBody}>
                <Text style={styles.dialogTitle}>{s.textConfirmModal?.title}</Text>
                <Text style={styles.dialogMsg}>{s.textConfirmModal?.message}</Text>
              </View>
              <View style={styles.dialogTwoBtns}>
                <Pressable
                  style={styles.dialogHalfBtn}
                  onPress={() => s.setField('textConfirmModal', null)}
                >
                  <Text style={styles.dialogCancelText}>Hủy</Text>
                </Pressable>
                <View style={styles.dialogVertDivider} />
                <Pressable
                  style={styles.dialogHalfBtn}
                  onPress={() => s.textConfirmModal?.onConfirm()}
                >
                  <Text
                    style={[
                      styles.dialogConfirmText,
                      s.textConfirmModal?.isDestructive && { color: COLORS.red },
                    ]}
                  >
                    {s.textConfirmModal?.confirmLabel}
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </PopInView>
        </Pressable>
      </Modal>

      {/* Popup 8: Add Quick Transfer Contact Modal */}
      <Modal
        visible={s.showAddContactModal}
        transparent
        animationType="fade"
        onRequestClose={() => s.setField('showAddContactModal', false)}
      >
        <Pressable
          style={[styles.overlay, androidKbPadding]}
          onPress={() => s.setField('showAddContactModal', false)}
        >
          <PopInView style={[styles.contactModalCard, SHADOWS.aiCard]}>
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View style={styles.contactModalBody}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalHeaderTitle}>Thêm người chuyển nhanh</Text>
                  <Pressable
                    onPress={() => s.setField('showAddContactModal', false)}
                    hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
                    style={styles.modalCloseSmall}
                  >
                    <X size={15} color={COLORS.textMuted} />
                  </Pressable>
                </View>

                <View style={[styles.underlineGroup, !!s.newContactStkError && { borderBottomColor: COLORS.red }]}>
                  <Text style={styles.fieldLabel}>Số tài khoản</Text>
                  <View style={styles.stkInputRow}>
                    <TextInput
                      value={s.newContactStk}
                      onChangeText={(text) => {
                        s.setField('newContactStk', text);
                        s.setField('verifiedNewContact', null);
                        s.setField('newContactStkError', '');
                      }}
                      placeholder="Nhập 6–14 chữ số (VD: 5566 7788)"
                      placeholderTextColor={COLORS.placeholder}
                      style={styles.stkInput}
                    />
                    <Pressable onPress={s.verifyNewContactStk} style={styles.verifyBtn}>
                      <Text style={styles.verifyBtnText}>Kiểm tra</Text>
                    </Pressable>
                  </View>
                </View>

                {s.verifiedNewContact && (
                  <View style={styles.verifiedBanner}>
                    <Text style={styles.verifiedText}>✓ {s.verifiedNewContact.ownerName}</Text>
                    <Text style={styles.verifiedText}>{s.verifiedNewContact.stk}</Text>
                  </View>
                )}

                <FieldError message={s.newContactStkError} />

                <View style={[styles.underlineGroup, !!s.newContactNameError && { borderBottomColor: COLORS.red }]}>
                  <Text style={styles.fieldLabel}>Tên gợi nhớ</Text>
                  <TextInput
                    value={s.newContactName}
                    onChangeText={(text) => {
                      s.setField('newContactName', text);
                      if (s.newContactNameError) s.setField('newContactNameError', '');
                    }}
                    placeholder="Ví dụ: Thu Hà"
                    placeholderTextColor={COLORS.placeholder}
                    style={styles.nameInput}
                  />
                </View>
                <FieldError message={s.newContactNameError} />

                <View>
                  <Text style={[styles.fieldLabel, { marginBottom: 6 }]}>Nhóm</Text>
                  <View style={styles.segmentWrap}>
                    {[
                      { id: 'Bạn bè', label: 'Bạn bè' },
                      { id: 'Gia đình', label: 'Gia đình' },
                      { id: 'Đồng nghiệp', label: 'Công việc' },
                      { id: 'Chia hóa đơn', label: 'Chia bill' },
                    ].map((tagItem) => {
                      const active = s.newContactTag === tagItem.id;
                      return (
                        <Pressable
                          key={tagItem.id}
                          onPress={() => s.setField('newContactTag', tagItem.id)}
                          style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                        >
                          <Text
                            numberOfLines={1}
                            style={[styles.segmentText, active && styles.segmentTextActive]}
                          >
                            {tagItem.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>

              <View style={styles.dialogTwoBtns}>
                <Pressable
                  style={styles.dialogHalfBtn}
                  onPress={() => s.setField('showAddContactModal', false)}
                >
                  <Text style={styles.dialogCancelText}>Hủy</Text>
                </Pressable>
                <View style={styles.dialogVertDivider} />
                <Pressable style={styles.dialogHalfBtn} onPress={s.createQuickContact}>
                  <Text
                    style={[
                      styles.dialogConfirmText,
                      !s.verifiedNewContact && { color: COLORS.placeholder },
                    ]}
                  >
                    Thêm mới
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </PopInView>
        </Pressable>
      </Modal>

      {/* Optional Dev Flow Map Modal (Hidden by default, toggleable from Profile) */}
      <Modal
        visible={s.showFlowMapModal}
        transparent
        animationType="slide"
        onRequestClose={() => s.setField('showFlowMapModal', false)}
      >
        <View style={styles.overlay}>
          <View style={[styles.flowMapSheet, SHADOWS.aiCard]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalHeaderTitle}>FinanceFlow UI Map</Text>
                <Text style={{ fontSize: 11, color: COLORS.textMuted }}>
                  11 Luồng • 27 Màn hình tương tác
                </Text>
              </View>
              <Pressable
                onPress={() => s.setField('showFlowMapModal', false)}
                hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
                style={styles.modalCloseSmall}
              >
                <X size={16} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
              <View style={{ gap: 14, paddingBottom: 16 }}>
                {FLOW_DIRECTORY.map((grp) => (
                  <View key={grp.flow}>
                    <Text style={styles.flowGroupTitle}>{grp.flow}</Text>
                    <View style={styles.flowChipWrap}>
                      {grp.screens.map((sc) => {
                        const active = s.activeScreen === sc.id;
                        return (
                          <Pressable
                            key={sc.id}
                            onPress={() => {
                              s.setActiveScreen(sc.id);
                              s.setField('showFlowMapModal', false);
                            }}
                            style={[styles.flowChip, active && styles.flowChipActive]}
                          >
                            <Text
                              style={[styles.flowChipText, active && styles.flowChipTextActive]}
                            >
                              {sc.code}. {sc.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  dialogBody: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    alignItems: 'center',
  },
  alertCircle: {
    width: 40,
    height: 40,
    borderRadius: 20, // /* circle */
    backgroundColor: COLORS.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  dialogTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  dialogMsg: {
    marginTop: 6,
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 18,
    textAlign: 'center',
  },
  dialogSingleBtn: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorderStrong,
    paddingVertical: 14,
    alignItems: 'center',
  },
  dialogTwoBtns: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorderStrong,
    flexDirection: 'row',
  },
  dialogHalfBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  dialogVertDivider: {
    width: 0.5,
    backgroundColor: COLORS.bgBorderStrong,
  },
  dialogCancelText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  dialogConfirmText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  archCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  archHeader: {
    width: '100%',
    height: 208,
    paddingTop: 20,
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: AURORA_PALETTE.backdropGradient[1],
    overflow: 'hidden',
    borderBottomLeftRadius: 120,
    borderBottomRightRadius: 120,
  },
  mascotStageOffset: {
    marginBottom: -32,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeGreen: {
    zIndex: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.greenSoft,
  },
  badgeGreenText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.green,
  },
  badgeWhite: {
    zIndex: 10,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlassStrong,
  },
  badgeWhiteText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  archContent: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 24,
    alignItems: 'center',
  },
  tagRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  tagLeft: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgPill,
  },
  tagLeftText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  tagRight: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.greenSoft,
  },
  tagRightText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.green,
  },
  archTitle: {
    fontSize: 17.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  archAmount: {
    marginTop: 6,
    fontSize: 21,
    fontWeight: '700',
    color: COLORS.plumAccent,
    fontVariant: ['tabular-nums'],
  },
  archDesc: {
    marginTop: 6,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
    textAlign: 'center',
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.plumDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.white,
  },
  secondaryBtn: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
    width: '100%',
  },
  actionLinkBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.plumAccent,
  },
  closeCircleBtn: {
    marginTop: 14,
    width: 44,
    height: 44,
    borderRadius: 22, // /* circle */
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctxPreviewCard: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  ctxPreviewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  ctxIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20, // /* circle */
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctxTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  ctxSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  ctxMenuBox: {
    width: 235,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.white,
    overflow: 'hidden',
  },
  ctxMenuItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  ctxMenuText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  menuDivider: {
    height: 0.5,
    backgroundColor: COLORS.bgBorder,
  },
  editModalCard: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: 20,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalHeaderTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalCloseSmall: {
    width: 30,
    height: 30,
    borderRadius: 15, // /* circle */
    backgroundColor: COLORS.bgPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  softInput: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgSoft,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  contactModalCard: {
    width: '100%',
    maxWidth: 330,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  contactModalBody: {
    padding: 20,
    gap: 14,
  },
  underlineGroup: {
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgBorderStrong,
  },
  stkInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stkInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    paddingVertical: 2,
  },
  verifyBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.plumTint,
  },
  verifyBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  verifiedBanner: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.greenSoft,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  verifiedText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.green,
  },
  errorText: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.red,
  },
  nameInput: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    paddingVertical: 2,
  },
  segmentWrap: {
    padding: 4,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bgPill,
    flexDirection: 'row',
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.plumDark,
  },
  segmentText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.white,
  },
  flowMapSheet: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: 18,
    gap: 12,
  },
  flowGroupTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  flowChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  flowChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgSoft,
  },
  flowChipActive: {
    backgroundColor: COLORS.plumDark,
  },
  flowChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  flowChipTextActive: {
    color: COLORS.white,
  },
});
