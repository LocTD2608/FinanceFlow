import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Switch,
  Platform,
  Keyboard,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bell,
  ChevronLeft,
  Utensils,
  ShoppingBag,
  Car,
  Film,
  Plane,
  GraduationCap,
  HeartHandshake,
  FileText,
  Home,
  ArrowRight,
  Wallet,
  Plus,
  Bookmark,
  BarChart2,
  Settings,
  Edit3,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  MoreHorizontal,
} from 'lucide-react-native';
import { useAuthStore } from '../../store/useAuthStore';
import { budgetApi, BudgetItem } from '../../api/budget';
import { categoryApi, CategoryItemData } from '../../api/category';

interface Props {
  onBackToFinance?: () => void;
  onNavigateToTab?: (tab: 'finance' | 'payment' | 'cash' | 'save' | 'chart' | 'settings') => void;
  hideBottomBar?: boolean;
}

const FALLBACK_CATEGORIES: CategoryItemData[] = [
  { _id: 'cat_food', id: 'cat_food', name: 'Ăn uống', type: 'expense', icon: 'utensils', color: '#F59E0B' },
  { _id: 'cat_shopping', id: 'cat_shopping', name: 'Mua sắm', type: 'expense', icon: 'shopping-bag', color: '#EC4899' },
  { _id: 'cat_transport', id: 'cat_transport', name: 'Đi lại', type: 'expense', icon: 'car', color: '#0284C7' },
  { _id: 'cat_entertainment', id: 'cat_entertainment', name: 'Giải trí', type: 'expense', icon: 'film', color: '#8B5CF6' },
  { _id: 'cat_bills', id: 'cat_bills', name: 'Hóa đơn & Tiện ích', type: 'expense', icon: 'file-text', color: '#10B981' },
  { _id: 'cat_other', id: 'cat_other', name: 'Khác (Chi)', type: 'expense', icon: 'more-horizontal', color: '#64748B' },
];

const getIconForCategoryName = (name: string) => {
  const lower = (name || '').toLowerCase();
  if (lower.includes('ăn') || lower.includes('uống')) return Utensils;
  if (lower.includes('mua') || lower.includes('sắm')) return ShoppingBag;
  if (lower.includes('đi') || lower.includes('chuyển') || lower.includes('xe')) return Car;
  if (lower.includes('giải trí') || lower.includes('phim')) return Film;
  if (lower.includes('du lịch')) return Plane;
  if (lower.includes('giáo dục') || lower.includes('học')) return GraduationCap;
  if (lower.includes('gia đình') || lower.includes('sức khỏe') || lower.includes('y tế')) return HeartHandshake;
  if (lower.includes('hóa đơn') || lower.includes('tiện ích')) return FileText;
  if (lower.includes('nhà') || lower.includes('thuê')) return Home;
  return MoreHorizontal;
};

export default function CreateBudgetScreen({ onBackToFinance, onNavigateToTab, hideBottomBar }: Props) {
  const { token } = useAuthStore();

  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [categories, setCategories] = useState<CategoryItemData[]>(FALLBACK_CATEGORIES);
  const [loadingBudgets, setLoadingBudgets] = useState(false);

  // State quản lý form tạo / sửa
  const [editingBudget, setEditingBudget] = useState<BudgetItem | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [amountStr, setAmountStr] = useState('3.500.000');
  const [selectedCat, setSelectedCat] = useState<CategoryItemData>(FALLBACK_CATEGORIES[0]);
  const [budgetName, setBudgetName] = useState('Ngân sách chi tiêu tháng');
  const [alertEnabled, setAlertEnabled] = useState(true);

  const loadCategoriesAndBudgets = useCallback(async () => {
    setLoadingBudgets(true);
    try {
      const [catRes, bdgRes] = await Promise.all([
        categoryApi.getCategories(token || undefined, 'expense'),
        budgetApi.getBudgets(token || undefined, currentMonthStr),
      ]);

      if (catRes?.success && Array.isArray(catRes.data) && catRes.data.length > 0) {
        setCategories(catRes.data);
        setSelectedCat((prev) => {
          const found = catRes.data.find(
            (c: CategoryItemData) =>
              (c._id || c.id) === (prev._id || prev.id) || c.name === prev.name
          );
          return found || catRes.data[0];
        });
      }

      if (bdgRes?.success && Array.isArray(bdgRes.data)) {
        setBudgets(bdgRes.data);
      }
    } finally {
      setLoadingBudgets(false);
    }
  }, [token, currentMonthStr]);

  useEffect(() => {
    loadCategoriesAndBudgets();
  }, [loadCategoriesAndBudgets]);

  const getBudgetCatName = (b: BudgetItem): string => {
    if (b.categoryId && typeof b.categoryId === 'object' && b.categoryId.name) {
      return b.categoryId.name;
    }
    const found = categories.find((c) => (c._id || c.id) === String(b.categoryId));
    return found ? found.name : 'Danh mục chi tiêu';
  };

  const getProgressColor = (percent: number) => {
    if (percent >= 100) return '#EF4444'; // Đỏ >= 100%
    if (percent >= 80) return '#F59E0B';  // Vàng 80-99%
    return '#10B981';                     // Xanh < 80%
  };

  const getStatusLabel = (percent: number) => {
    if (percent >= 100) return 'Vượt hạn mức';
    if (percent >= 80) return 'Sắp chạm ngưỡng (>=80%)';
    return 'Trong hạn mức an toàn';
  };

  const handleActivate = async () => {
    Keyboard.dismiss();
    const numericAmount = Number(amountStr.replace(/[^0-9]/g, ''));
    if (!numericAmount || numericAmount <= 0) {
      Alert.alert('Lỗi', 'Vui lòng nhập hạn mức ngân sách hợp lệ (> 0đ).');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingBudget) {
        const bId = editingBudget._id || editingBudget.id || '';
        const res = await budgetApi.updateBudget(token || undefined, bId, {
          limitAmount: numericAmount,
          alertThreshold80: alertEnabled,
        });
        if (res.success) {
          setEditingBudget(null);
          await loadCategoriesAndBudgets();
          setIsSuccess(true);
        } else {
          Alert.alert('Thông báo', res.message || 'Không thể cập nhật ngân sách.');
        }
      } else {
        const catId = selectedCat._id || selectedCat.id;
        const isRealMongoId = catId && /^[a-f\d]{24}$/i.test(String(catId));
        const res = await budgetApi.createBudget(token || undefined, {
          ...(isRealMongoId ? { categoryId: String(catId) } : {}),
          categoryName: selectedCat.name,
          limitAmount: numericAmount,
          month: currentMonthStr,
          alertThreshold80: alertEnabled,
          upsert: true,
        });

        if (res.success) {
          await loadCategoriesAndBudgets();
          setIsSuccess(true);
        } else {
          Alert.alert('Thông báo', res.message || 'Không thể tạo ngân sách.');
        }
      }
    } catch (err: any) {
      Alert.alert('Lỗi', err?.message || 'Có lỗi kết nối khi lưu ngân sách.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEditBudget = (b: BudgetItem) => {
    setEditingBudget(b);
    setIsSuccess(false);
    setAmountStr(Number(b.limitAmount || 0).toLocaleString('vi-VN'));
    setAlertEnabled(b.alertThreshold80 !== false);
    const catName = getBudgetCatName(b);
    const match = categories.find((c) => c.name === catName);
    if (match) setSelectedCat(match);
  };

  const handleDeleteBudget = (b: BudgetItem) => {
    const catName = getBudgetCatName(b);
    const bId = b._id || b.id || '';
    Alert.alert(
      'Xóa ngân sách',
      `Bạn có chắc muốn xóa ngân sách danh mục "${catName}"?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            const res = await budgetApi.deleteBudget(token || undefined, bId);
            if (res.success) {
              if (editingBudget && (editingBudget._id || editingBudget.id) === bId) {
                setEditingBudget(null);
              }
              await loadCategoriesAndBudgets();
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể xóa ngân sách.');
            }
          },
        },
      ]
    );
  };

  const handleEdit = () => {
    setIsSuccess(false);
  };

  const handleConfirm = () => {
    setIsSuccess(false);
    setEditingBudget(null);
  };

  const totalLimit = budgets.reduce((s, b) => s + (b.limitAmount || 0), 0);
  const totalSpent = budgets.reduce((s, b) => s + (b.spentAmount || 0), 0);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
              {/* Top Header Navigation */}
              <View style={styles.topHeader}>
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => {
                    if (onNavigateToTab) onNavigateToTab('finance');
                    else if (onBackToFinance) onBackToFinance();
                  }}
                  activeOpacity={0.7}
                >
                  <ChevronLeft size={20} color="#0F172A" />
                </TouchableOpacity>

                <View style={styles.headerLinks}>
                  <View style={styles.headerLinkActiveBox}>
                    <Text style={styles.headerLinkActive}>Quản lý ngân sách</Text>
                    <View style={styles.activeUnderline} />
                  </View>

                  <TouchableOpacity
                    onPress={() => onNavigateToTab && onNavigateToTab('cash')}
                    activeOpacity={0.7}
                    style={styles.headerLinkBtn}
                  >
                    <Text style={styles.headerLinkInactive}>Thêm/Trừ tiền mặt</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.bellBtn}
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Bell size={24} color="#0284C7" strokeWidth={2} />
                  <View style={styles.bellDot} />
                </TouchableOpacity>
              </View>

              {/* DANH SÁCH NGÂN SÁCH ĐÃ LƯU TRONG THÁNG */}
              <View style={styles.savedSectionCard}>
                <View style={styles.savedHeaderRow}>
                  <View>
                    <Text style={styles.savedSectionTitle}>
                      Ngân sách tháng {now.getMonth() + 1}/{now.getFullYear()}
                    </Text>
                    <Text style={styles.savedSectionSub}>
                      Đã chi {totalSpent.toLocaleString('vi-VN')} đ / {totalLimit.toLocaleString('vi-VN')} đ
                    </Text>
                  </View>
                  {loadingBudgets && <ActivityIndicator size="small" color="#0284C7" />}
                </View>

                {budgets.length === 0 ? (
                  <Text style={styles.emptyBudgetText}>
                    Chưa có ngân sách nào trong tháng này. Hãy thiết lập hạn mức bên dưới!
                  </Text>
                ) : (
                  budgets.map((b) => {
                    const bId = b._id || b.id || Math.random().toString();
                    const catName = getBudgetCatName(b);
                    const spent = b.spentAmount || 0;
                    const limit = b.limitAmount || 0;
                    const percent =
                      b.usagePercent !== undefined
                        ? b.usagePercent
                        : limit > 0
                        ? Math.round((spent / limit) * 100)
                        : 0;
                    const barColor = getProgressColor(percent);
                    const isOver = percent >= 100;
                    const isWarn = percent >= 80 && percent < 100;

                    return (
                      <View key={bId} style={styles.budgetListItem}>
                        <View style={styles.budgetItemTop}>
                          <View style={{ flex: 1 }}>
                            <View style={styles.budgetItemTitleRow}>
                              <Text style={styles.budgetItemName}>{catName}</Text>
                              <View
                                style={[
                                  styles.statusPill,
                                  { backgroundColor: `${barColor}18` },
                                ]}
                              >
                                {isOver || isWarn ? (
                                  <AlertTriangle size={12} color={barColor} />
                                ) : (
                                  <CheckCircle2 size={12} color={barColor} />
                                )}
                                <Text style={[styles.statusPillText, { color: barColor }]}>
                                  {percent}% • {getStatusLabel(percent)}
                                </Text>
                              </View>
                            </View>
                            <Text style={styles.budgetAmountsText}>
                              Đã tiêu:{' '}
                              <Text style={{ fontWeight: '800', color: barColor }}>
                                {spent.toLocaleString('vi-VN')} đ
                              </Text>{' '}
                              / {limit.toLocaleString('vi-VN')} đ
                            </Text>
                            {isOver && (
                              <Text style={styles.overBudgetWarningText}>
                                ⚠️ Đã vượt hạn mức {(spent - limit).toLocaleString('vi-VN')} đ!
                              </Text>
                            )}
                          </View>

                          <View style={styles.budgetItemActions}>
                            <TouchableOpacity
                              style={styles.iconActionBtn}
                              onPress={() => handleStartEditBudget(b)}
                            >
                              <Edit3 size={15} color="#0284C7" />
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.iconActionBtn}
                              onPress={() => handleDeleteBudget(b)}
                            >
                              <Trash2 size={15} color="#EF4444" />
                            </TouchableOpacity>
                          </View>
                        </View>

                        {/* Thanh tiến độ màu */}
                        <View style={styles.progressTrack}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${Math.min(100, Math.max(0, percent))}%`,
                                backgroundColor: barColor,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })
                )}
              </View>

              {!isSuccess ? (
                <View style={styles.formContainer}>
                  {/* Card 1: Hạn mức ngân sách mong muốn */}
                  <View style={styles.card}>
                    <View style={styles.formCardTitleRow}>
                      <Text style={styles.cardLabel}>
                        {editingBudget
                          ? `Chỉnh sửa hạn mức: ${getBudgetCatName(editingBudget)}`
                          : 'Thiết lập / Cập nhật hạn mức'}
                      </Text>
                      {editingBudget && (
                        <TouchableOpacity onPress={() => setEditingBudget(null)}>
                          <Text style={styles.cancelEditLink}>+ Tạo mới</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                    <View style={styles.amountInputRow}>
                      <Text style={styles.currencySymbol}>đ</Text>
                      <TextInput
                        style={styles.amountTextInput}
                        value={amountStr}
                        onChangeText={(t) => {
                          const num = t.replace(/[^0-9]/g, '');
                          if (!num) {
                            setAmountStr('0');
                          } else {
                            setAmountStr(Number(num).toLocaleString('vi-VN'));
                          }
                        }}
                        keyboardType="number-pad"
                        returnKeyType="done"
                        onSubmitEditing={Keyboard.dismiss}
                      />
                      <View style={styles.cursorBar} />
                    </View>
                  </View>

                  {/* Card 2: Chọn danh mục áp dụng (từ /api/categories) */}
                  {!editingBudget && (
                    <View style={styles.card}>
                      <Text style={styles.cardLabel}>Chọn danh mục chi tiêu áp dụng</Text>
                      <View style={styles.categoriesGrid}>
                        {categories.map((cat) => {
                          const IconComp = getIconForCategoryName(cat.name);
                          const isSelected =
                            (cat._id || cat.id) === (selectedCat._id || selectedCat.id) ||
                            cat.name === selectedCat.name;
                          return (
                            <TouchableOpacity
                              key={cat._id || cat.id || cat.name}
                              style={[
                                styles.categoryItem,
                                isSelected && styles.categoryItemSelected,
                              ]}
                              activeOpacity={0.8}
                              onPress={() => setSelectedCat(cat)}
                            >
                              <IconComp
                                size={20}
                                color={isSelected ? '#0284C7' : '#0F172A'}
                                strokeWidth={2}
                              />
                              <Text
                                style={[
                                  styles.categoryText,
                                  isSelected && styles.categoryTextSelected,
                                ]}
                                numberOfLines={1}
                              >
                                {cat.name}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {/* Card 3: Tên ngân sách & Cảnh báo 80% */}
                  <View style={styles.card}>
                    <Text style={styles.cardLabel}>Ghi chú ngân sách (Tùy chọn)</Text>
                    <TextInput
                      style={styles.budgetInput}
                      value={budgetName}
                      onChangeText={setBudgetName}
                      placeholder="Nhập tên ngân sách..."
                      placeholderTextColor="#94A3B8"
                      returnKeyType="done"
                      onSubmitEditing={Keyboard.dismiss}
                    />

                    {/* Hàng Cảnh báo khi đạt 80% */}
                    <View style={styles.alertRow}>
                      <View style={styles.alertLeft}>
                        <Bell size={18} color="#0F172A" />
                        <Text style={styles.alertText}>Cảnh báo khi đạt 80% / 100%</Text>
                      </View>
                      <Switch
                        value={alertEnabled}
                        onValueChange={setAlertEnabled}
                        trackColor={{ false: '#CBD5E1', true: '#0284C7' }}
                        thumbColor="#FFFFFF"
                        ios_backgroundColor="#CBD5E1"
                      />
                    </View>
                  </View>

                  {/* Nút Kích hoạt ngân sách ➔ */}
                  <TouchableOpacity
                    style={[styles.activateBtn, isSubmitting && { opacity: 0.7 }]}
                    activeOpacity={0.85}
                    onPress={handleActivate}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text style={styles.activateBtnText}>
                          {editingBudget ? 'Lưu hạn mức mới' : 'Kích hoạt ngân sách'}
                        </Text>
                        <ArrowRight size={20} color="#FFFFFF" strokeWidth={2.5} />
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.successContainer}>
                  <View style={styles.successCard}>
                    <Text style={styles.successTitle}>Lưu ngân sách thành công!</Text>

                    <View style={styles.successBox}>
                      <Text style={styles.successBoxLabel}>Số tiền cho ngân sách:</Text>
                      <Text style={styles.successAmount}>{amountStr || '3.500.000'} đ</Text>
                    </View>

                    <View style={styles.successBox}>
                      <Text style={styles.successCategoryText}>
                        Áp dụng cho danh mục{' '}
                        <Text style={styles.highlightRedCategory}>
                          {selectedCat.name}
                        </Text>
                      </Text>
                    </View>

                    <View style={styles.successActionsRow}>
                      <TouchableOpacity
                        style={[styles.pillButton, styles.pillButtonPrimary]}
                        activeOpacity={0.8}
                        onPress={handleConfirm}
                      >
                        <Text style={styles.pillButtonTextPrimary}>Tiếp tục quản lý</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.pillButton, styles.pillButtonSecondary]}
                        activeOpacity={0.8}
                        onPress={handleEdit}
                      >
                        <Text style={styles.pillButtonTextSecondary}>Chỉnh sửa</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Thanh Floating Bottom Navigation chuẩn thiết kế */}
            {!hideBottomBar && (
              <View style={styles.bottomNavContainer}>
                <View style={styles.bottomNavBar}>
                  <TouchableOpacity
                    style={styles.navItem}
                    onPress={() => {
                      if (onNavigateToTab) onNavigateToTab('finance');
                      else if (onBackToFinance) onBackToFinance();
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.navIconCircle}>
                      <Wallet size={20} color="#64748B" />
                    </View>
                    <Text style={styles.navLabel}>Tài chính</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.navItem}
                    onPress={() => {
                      if (onNavigateToTab) onNavigateToTab('cash');
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.navIconCircle}>
                      <Plus size={20} color="#64748B" />
                    </View>
                    <Text style={styles.navLabel}>Thêm</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.navItem}
                    onPress={() => {
                      if (onNavigateToTab) onNavigateToTab('save');
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.navIconCircle, styles.navIconCircleActive]}>
                      <Bookmark size={20} color="#0F172A" />
                    </View>
                    <Text style={[styles.navLabel, styles.navLabelActive]}>Lưu</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.navItem}
                    onPress={() => {
                      if (onNavigateToTab) onNavigateToTab('chart');
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.navIconCircle}>
                      <BarChart2 size={20} color="#64748B" />
                    </View>
                    <Text style={styles.navLabel}>Biểu đồ</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.navItem}
                    onPress={() => {
                      if (onNavigateToTab) onNavigateToTab('settings');
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.navIconCircle}>
                      <Settings size={20} color="#64748B" />
                    </View>
                    <Text style={styles.navLabel}>Cài đặt</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#BAE6FD',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 4 : 0,
  },
  scrollContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 115,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  headerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  headerLinkActiveBox: {
    alignItems: 'center',
  },
  headerLinkActive: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  activeUnderline: {
    marginTop: 4,
    width: 44,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#0284C7',
  },
  headerLinkBtn: {
    paddingVertical: 4,
  },
  headerLinkInactive: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  bellBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#BAE6FD',
  },
  savedSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  savedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  savedSectionTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  savedSectionSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  emptyBudgetText: {
    fontSize: 12.5,
    color: '#64748B',
    fontStyle: 'italic',
    paddingVertical: 8,
  },
  budgetListItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  budgetItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  budgetItemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  budgetItemName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  budgetAmountsText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  overBudgetWarningText: {
    fontSize: 11.5,
    color: '#DC2626',
    fontWeight: '800',
    marginTop: 2,
  },
  budgetItemActions: {
    flexDirection: 'row',
    gap: 6,
    marginLeft: 8,
  },
  iconActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  formContainer: {
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  formCardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cancelEditLink: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0284C7',
  },
  cardLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 12,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F9FF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    textDecorationLine: 'underline',
    marginRight: 6,
  },
  amountTextInput: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F172A',
    minWidth: 120,
    textAlign: 'center',
    padding: 0,
  },
  cursorBar: {
    width: 2,
    height: 28,
    backgroundColor: '#0284C7',
    marginLeft: 4,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  categoryItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  categoryItemSelected: {
    backgroundColor: '#E0F2FE',
    borderColor: '#0284C7',
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  categoryTextSelected: {
    color: '#0284C7',
    fontWeight: '800',
  },
  budgetInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '600',
    marginBottom: 14,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  alertLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  alertText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  activateBtn: {
    backgroundColor: '#0284C7',
    borderRadius: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 5,
  },
  activateBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  successContainer: {
    marginTop: 8,
  },
  successCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 4,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 16,
  },
  successBox: {
    width: '100%',
    backgroundColor: '#F0F9FF',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  successBoxLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 4,
  },
  successAmount: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0284C7',
  },
  successCategoryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  highlightRedCategory: {
    color: '#EF4444',
    fontWeight: '900',
  },
  successActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    width: '100%',
  },
  pillButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 16,
    alignItems: 'center',
  },
  pillButtonPrimary: {
    backgroundColor: '#0284C7',
  },
  pillButtonSecondary: {
    backgroundColor: '#F1F5F9',
  },
  pillButtonTextPrimary: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  pillButtonTextSecondary: {
    color: '#334155',
    fontWeight: '800',
    fontSize: 14,
  },
  bottomNavContainer: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    right: 14,
  },
  bottomNavBar: {
    backgroundColor: '#F8FAFC',
    borderRadius: 36,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 6,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  navIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  navIconCircleActive: {
    backgroundColor: '#E0F2FE',
  },
  navLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 3,
  },
  navLabelActive: {
    color: '#0F172A',
    fontWeight: '800',
  },
});
