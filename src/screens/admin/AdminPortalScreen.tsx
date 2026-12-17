import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ShieldCheck,
  Smartphone,
  LogOut,
  Search,
  Lock,
  Unlock,
  UserCheck,
  UserX,
  Plus,
  Trash2,
  RefreshCw,
  Pencil,
  Check,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
} from 'lucide-react-native';
import { useAuthStore } from '../../store/useAuthStore';
import {
  adminApi,
  AdminMetrics,
  ChatbotOverviewData,
  ChatbotPolicyConfig,
  SystemCategory,
} from '../../api/admin';
import { User } from '../../api/auth';
import {
  COLORS,
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  SYSTEM_CATEGORY_PALETTE,
  CATEGORY_ICON_POOL,
  resolveIcon,
  normalizeIconKey,
} from '../../constants/theme';
import { TactilePressable } from '../../components/Motion';
import { TactileToggleSwitch } from '../../components/TactileToggleSwitch';
import { AnimatedSegmentedTabs } from '../../components/ui/AnimatedSegmentedTabs';
import {
  ModalSheetFrame,
  SurfaceCard,
  TactileButton,
} from '../../components/ui/Primitives';

interface AdminPortalProps {
  onLogout: () => void;
}

type TabType = 'metrics' | 'users' | 'categories' | 'chatbot';
type CategoryTabType = 'expense' | 'income';

const PALETTE = SYSTEM_CATEGORY_PALETTE;
const PAGE_LIMIT = 15;

const MAIN_TABS: Array<{ key: TabType; label: string }> = [
  { key: 'metrics', label: 'Thống kê' },
  { key: 'users', label: 'Người dùng' },
  { key: 'categories', label: 'Danh mục' },
  { key: 'chatbot', label: 'AI & Quy tắc' },
];

const CATEGORY_TABS: Array<{ key: CategoryTabType; label: string }> = [
  { key: 'expense', label: 'Chi tiêu (Expense)' },
  { key: 'income', label: 'Thu nhập (Income)' },
];

export default function AdminPortalScreen({ onLogout }: AdminPortalProps) {
  const { user: currentUser, token, setActiveMode, logout } = useAuthStore();
  const [activeTab, setActiveTab] = useState<TabType>('metrics');

  // Metrics State
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  // Users State
  const [users, setUsers] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'user'>('all');
  const [userPage, setUserPage] = useState(1);
  const [userTotalPages, setUserTotalPages] = useState(1);
  const [userTotal, setUserTotal] = useState(0);

  // Categories State
  const [categories, setCategories] = useState<SystemCategory[]>([]);
  const [categoryType, setCategoryType] = useState<CategoryTabType>('expense');
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<SystemCategory | null>(null);
  const [catNameInput, setCatNameInput] = useState('');
  const [catIconInput, setCatIconInput] = useState<string>('tag');
  const [catColorInput, setCatColorInput] = useState<string>(
    SYSTEM_CATEGORY_PALETTE[5] || COLORS.info
  );
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  // Chatbot Governance State
  const [chatbotOverview, setChatbotOverview] = useState<ChatbotOverviewData | null>(null);
  const [policyDraft, setPolicyDraft] = useState<ChatbotPolicyConfig | null>(null);
  const [isLoadingChatbot, setIsLoadingChatbot] = useState(false);
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);
  const [chatbotError, setChatbotError] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    setIsLoadingMetrics(true);
    setMetricsError(null);
    try {
      const res = await adminApi.getMetrics(token);
      if (res.success && res.metrics) {
        setMetrics(res.metrics);
      }
    } catch (err: any) {
      setMetricsError(err?.message || 'Không thể tải thống kê hệ thống.');
    } finally {
      setIsLoadingMetrics(false);
    }
  }, [token]);

  const loadUsers = useCallback(
    async (targetPage = userPage) => {
      setIsLoadingUsers(true);
      setUsersError(null);
      try {
        const res = await adminApi.getUsers(token, {
          search: searchQuery,
          status: statusFilter,
          role: roleFilter,
          page: targetPage,
          limit: PAGE_LIMIT,
        });
        if (res.success) {
          setUsers(res.users);
          setUserPage(res.pagination?.page || targetPage);
          setUserTotalPages(res.pagination?.totalPages || 1);
          setUserTotal(res.pagination?.total ?? res.users.length);
        }
      } catch (err: any) {
        setUsersError(err?.message || 'Không thể tải danh sách người dùng.');
      } finally {
        setIsLoadingUsers(false);
      }
    },
    [token, searchQuery, statusFilter, roleFilter, userPage]
  );

  const loadCategories = useCallback(async () => {
    setIsLoadingCategories(true);
    setCategoriesError(null);
    try {
      const res = await adminApi.getCategories(token);
      if (res.success) {
        setCategories(res.categories);
      }
    } catch (err: any) {
      setCategoriesError(err?.message || 'Không thể tải danh mục hệ thống.');
    } finally {
      setIsLoadingCategories(false);
    }
  }, [token]);

  const loadChatbotOverview = useCallback(async () => {
    setIsLoadingChatbot(true);
    setChatbotError(null);
    try {
      const res = await adminApi.getChatbotOverview(token);
      if (res.success && res.data) {
        setChatbotOverview(res.data);
        setPolicyDraft(res.data.policy);
      }
    } catch (err: any) {
      setChatbotError(err?.message || 'Không thể tải cấu hình & giám sát Chatbot.');
    } finally {
      setIsLoadingChatbot(false);
    }
  }, [token]);

  useEffect(() => {
    if (activeTab === 'metrics') loadMetrics();
    if (activeTab === 'users') loadUsers(userPage);
    if (activeTab === 'categories') loadCategories();
    if (activeTab === 'chatbot') loadChatbotOverview();
  }, [activeTab, loadMetrics, loadUsers, loadCategories, loadChatbotOverview, userPage]);

  const handleToggleStatus = (targetUser: User) => {
    const isSelf = targetUser.id === currentUser?.id;
    if (isSelf) {
      Alert.alert('Cảnh báo an toàn', 'Bạn không thể tự khóa tài khoản của chính mình.');
      return;
    }
    const newStatus = targetUser.status === 'locked' ? 'active' : 'locked';
    const actionText = newStatus === 'locked' ? 'khóa' : 'mở khóa';

    Alert.alert(
      'Xác nhận thao tác',
      `Bạn có chắc chắn muốn ${actionText} tài khoản "${targetUser.username || targetUser.email}"?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đồng ý',
          style: newStatus === 'locked' ? 'destructive' : 'default',
          onPress: async () => {
            const res = await adminApi.updateUserStatus(token, targetUser.id, newStatus);
            if (res.success) {
              Alert.alert('Thành công', res.message);
              loadUsers(userPage);
              loadMetrics();
            } else {
              Alert.alert('Thất bại', res.message);
            }
          },
        },
      ]
    );
  };

  const handleToggleRole = (targetUser: User) => {
    const isSelf = targetUser.id === currentUser?.id;
    const newRole = targetUser.role === 'admin' ? 'user' : 'admin';

    if (isSelf && newRole === 'user') {
      Alert.alert('Cảnh báo an toàn', 'Bạn không thể tự tước quyền Quản trị viên của chính mình.');
      return;
    }

    const actionText =
      newRole === 'admin' ? 'nâng cấp thành Quản trị viên' : 'hạ quyền xuống Người dùng';

    Alert.alert(
      'Xác nhận phân quyền',
      `Bạn có muốn ${actionText} cho "${targetUser.username || targetUser.email}"?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận',
          onPress: async () => {
            const res = await adminApi.updateUserRole(token, targetUser.id, newRole);
            if (res.success) {
              Alert.alert('Thành công', res.message);
              loadUsers(userPage);
              loadMetrics();
            } else {
              Alert.alert('Thất bại', res.message);
            }
          },
        },
      ]
    );
  };

  const openCreateCategoryModal = () => {
    setEditingCategory(null);
    setCatNameInput('');
    setCatIconInput('tag');
    setCatColorInput(SYSTEM_CATEGORY_PALETTE[5] || COLORS.info);
    setShowCategoryModal(true);
  };

  const openEditCategoryModal = (cat: SystemCategory) => {
    setEditingCategory(cat);
    setCatNameInput(cat.name);
    setCatIconInput(normalizeIconKey(cat.icon));
    setCatColorInput(cat.color || SYSTEM_CATEGORY_PALETTE[5] || COLORS.info);
    setShowCategoryModal(true);
  };

  const handleSaveCategory = async () => {
    const trimmed = catNameInput.trim();
    if (!trimmed) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên danh mục.');
      return;
    }
    setIsSavingCategory(true);
    try {
      const res = editingCategory
        ? await adminApi.updateCategory(token, editingCategory._id, {
            name: trimmed,
            type: editingCategory.type,
            icon: catIconInput,
            color: catColorInput,
          })
        : await adminApi.createCategory(token, {
            name: trimmed,
            type: categoryType,
            icon: catIconInput,
            color: catColorInput,
          });

      if (res.success) {
        Alert.alert('Thành công', res.message);
        setShowCategoryModal(false);
        setEditingCategory(null);
        setCatNameInput('');
        await Promise.all([loadCategories(), loadMetrics()]);
      } else {
        Alert.alert('Không thể lưu danh mục', res.message);
      }
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleDeleteCategory = (cat: SystemCategory) => {
    Alert.alert(
      'Xác nhận ẩn danh mục',
      `Ẩn danh mục mặc định "${cat.name}"? Các giao dịch cũ vẫn giữ nguyên dữ liệu lịch sử.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            const res = await adminApi.deleteCategory(token, cat._id);
            if (res.success) {
              Alert.alert('Thành công', res.message);
              await Promise.all([loadCategories(), loadMetrics()]);
            } else {
              Alert.alert('Lỗi', res.message);
            }
          },
        },
      ]
    );
  };

  const handleSaveChatbotPolicy = async () => {
    if (!policyDraft) return;
    setIsSavingPolicy(true);
    try {
      const res = await adminApi.updateChatbotPolicy(token, policyDraft);
      if (res.success) {
        Alert.alert('Thành công', res.message || 'Đã lưu quy tắc Chatbot AI.');
        await loadChatbotOverview();
      } else {
        Alert.alert('Không thể lưu', res.message || 'Vui lòng kiểm tra lại giá trị.');
      }
    } finally {
      setIsSavingPolicy(false);
    }
  };

  const renderErrorBanner = (message: string | null, onRetry: () => void) => {
    if (!message) return null;
    return (
      <SurfaceCard variant="dark" padding="md" style={styles.errorBanner}>
        <View style={styles.errorBannerRow}>
          <AlertTriangle size={18} color={COLORS.redBorder} />
          <Text style={styles.errorBannerText}>{message}</Text>
        </View>
        <TactileButton
          label="Thử lại"
          variant="dark"
          size="sm"
          onPress={onRetry}
          leftIcon={<RefreshCw size={14} color={COLORS.textOnDark} />}
        />
      </SurfaceCard>
    );
  };

  const PreviewModalIcon = resolveIcon(catIconInput);

  return (
    <SafeAreaView style={styles.container}>
      {/* 1. Header & Dual-Mode Controls */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.adminBadge}>
            <ShieldCheck size={15} color={COLORS.textOnDark} />
            <Text style={styles.adminBadgeText}>Admin Portal</Text>
          </View>
          <Text style={styles.headerTitle}>Hệ Thống Quản Trị</Text>
          <Text style={styles.headerSub}>
            Xin chào, <Text style={styles.adminName}>{currentUser?.username || 'Admin'}</Text>
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TactileButton
            label="Chế độ User"
            variant="dark"
            size="md"
            leftIcon={<Smartphone size={16} color={COLORS.textOnDark} />}
            onPress={() => setActiveMode('user')}
            accessibilityLabel="Chế độ User"
            style={styles.modeSwitchBtn}
          />

          <TactilePressable
            minTouchTarget
            style={styles.logoutBtn}
            onPress={async () => {
              await logout();
              onLogout();
            }}
            accessibilityRole="button"
            accessibilityLabel="Đăng xuất"
          >
            <LogOut size={18} color={COLORS.red} />
          </TactilePressable>
        </View>
      </View>

      {/* 2. Navigation Tabs */}
      <View style={styles.tabBarWrap}>
        <AnimatedSegmentedTabs<TabType>
          variant="dark"
          compact
          value={activeTab}
          onChange={setActiveTab}
          options={MAIN_TABS}
        />
      </View>

      {/* 3. Tab Content */}
      <View style={styles.content}>
        {/* TAB 1: METRICS */}
        {activeTab === 'metrics' && (
          <ScrollView
            contentContainerStyle={styles.tabScroll}
            refreshControl={
              <RefreshControl
                refreshing={isLoadingMetrics}
                onRefresh={loadMetrics}
                tintColor={COLORS.plumLight}
              />
            }
          >
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Chỉ số Hệ thống (Overview)</Text>
              <TactilePressable
                minTouchTarget
                onPress={loadMetrics}
                style={styles.refreshBtn}
                accessibilityRole="button"
                accessibilityLabel="Làm mới thống kê"
              >
                <RefreshCw size={18} color={COLORS.textOnDark} />
              </TactilePressable>
            </View>

            {renderErrorBanner(metricsError, loadMetrics)}

            {isLoadingMetrics && !metrics ? (
              <ActivityIndicator size="large" color={COLORS.plumLight} style={styles.loader} />
            ) : metrics ? (
              <>
                <View style={styles.metricsGrid}>
                  <SurfaceCard
                    variant="dark"
                    padding="lg"
                    style={[styles.metricCard, { borderLeftColor: COLORS.plumLight }]}
                  >
                    <Text style={styles.metricLabel}>Tổng Người Dùng</Text>
                    <Text style={[styles.metricValue, TYPOGRAPHY.tabularNum]}>
                      {metrics.totalUsers}
                    </Text>
                    <Text style={styles.metricSub}>Tài khoản đăng ký</Text>
                  </SurfaceCard>

                  <SurfaceCard
                    variant="dark"
                    padding="lg"
                    style={[styles.metricCard, { borderLeftColor: COLORS.green }]}
                  >
                    <Text style={styles.metricLabel}>Đang Hoạt Động</Text>
                    <Text
                      style={[
                        styles.metricValue,
                        TYPOGRAPHY.tabularNum,
                        { color: COLORS.greenBorder },
                      ]}
                    >
                      {metrics.activeUsers}
                    </Text>
                    <Text style={styles.metricSub}>Trạng thái Active</Text>
                  </SurfaceCard>

                  <SurfaceCard
                    variant="dark"
                    padding="lg"
                    style={[styles.metricCard, { borderLeftColor: COLORS.red }]}
                  >
                    <Text style={styles.metricLabel}>Tài Khoản Bị Khóa</Text>
                    <Text
                      style={[
                        styles.metricValue,
                        TYPOGRAPHY.tabularNum,
                        { color: COLORS.redBorder },
                      ]}
                    >
                      {metrics.lockedUsers}
                    </Text>
                    <Text style={styles.metricSub}>Trạng thái Locked</Text>
                  </SurfaceCard>

                  <SurfaceCard
                    variant="dark"
                    padding="lg"
                    style={[styles.metricCard, { borderLeftColor: COLORS.info }]}
                  >
                    <Text style={styles.metricLabel}>Quản Trị Viên (Admin)</Text>
                    <Text
                      style={[
                        styles.metricValue,
                        TYPOGRAPHY.tabularNum,
                        { color: COLORS.infoBorder },
                      ]}
                    >
                      {metrics.adminUsers}
                    </Text>
                    <Text style={styles.metricSub}>Toàn quyền hệ thống</Text>
                  </SurfaceCard>
                </View>

                <SurfaceCard variant="dark" padding="lg" style={styles.infoBox}>
                  <Text style={styles.infoTitle}>Thông số Hoạt động</Text>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Tổng số giao dịch toàn sàn:</Text>
                    <Text style={[styles.infoVal, TYPOGRAPHY.tabularNum]}>
                      {metrics.totalTransactions} giao dịch
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Danh mục mẫu mặc định:</Text>
                    <Text style={[styles.infoVal, TYPOGRAPHY.tabularNum]}>
                      {metrics.totalDefaultCategories} danh mục
                    </Text>
                  </View>
                  <View style={[styles.infoRow, styles.infoRowLast]}>
                    <Text style={styles.infoLabel}>Tỷ lệ tài khoản hoạt động:</Text>
                    <Text style={[styles.infoVal, TYPOGRAPHY.tabularNum]}>
                      {metrics.totalUsers > 0
                        ? Math.round((metrics.activeUsers / metrics.totalUsers) * 100)
                        : 100}
                      %
                    </Text>
                  </View>
                </SurfaceCard>
              </>
            ) : null}
          </ScrollView>
        )}

        {/* TAB 2: USER MANAGEMENT */}
        {activeTab === 'users' && (
          <View style={styles.flexOne}>
            <View style={styles.userFilterBox}>
              <View style={styles.searchBar}>
                <Search size={18} color={COLORS.textOnDarkMuted} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Tìm theo email, tên, số điện thoại..."
                  placeholderTextColor={COLORS.textOnDarkMuted}
                  value={searchQuery}
                  onChangeText={(text) => {
                    setSearchQuery(text);
                    if (userPage !== 1) setUserPage(1);
                  }}
                  onSubmitEditing={() => loadUsers(1)}
                />
                {searchQuery.length > 0 && (
                  <TactilePressable
                    minTouchTarget
                    onPress={() => {
                      setSearchQuery('');
                      setUserPage(1);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Xóa từ khóa tìm kiếm"
                  >
                    <X size={16} color={COLORS.textOnDarkMuted} />
                  </TactilePressable>
                )}
              </View>

              <View style={styles.filterRow}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <TactilePressable
                    minTouchTarget
                    style={[styles.pill, statusFilter === 'all' && styles.pillActive]}
                    onPress={() => {
                      setStatusFilter('all');
                      setUserPage(1);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Lọc tất cả tài khoản"
                    accessibilityState={{ selected: statusFilter === 'all' }}
                  >
                    <Text style={[styles.pillText, statusFilter === 'all' && styles.pillTextActive]}>
                      Tất cả
                    </Text>
                  </TactilePressable>
                  <TactilePressable
                    minTouchTarget
                    style={[styles.pill, statusFilter === 'active' && styles.pillActive]}
                    onPress={() => {
                      setStatusFilter('active');
                      setUserPage(1);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Lọc tài khoản hoạt động"
                    accessibilityState={{ selected: statusFilter === 'active' }}
                  >
                    <Text
                      style={[styles.pillText, statusFilter === 'active' && styles.pillTextActive]}
                    >
                      Hoạt động
                    </Text>
                  </TactilePressable>
                  <TactilePressable
                    minTouchTarget
                    style={[styles.pill, statusFilter === 'locked' && styles.pillActive]}
                    onPress={() => {
                      setStatusFilter('locked');
                      setUserPage(1);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Lọc tài khoản đã khóa"
                    accessibilityState={{ selected: statusFilter === 'locked' }}
                  >
                    <Text
                      style={[styles.pillText, statusFilter === 'locked' && styles.pillTextActive]}
                    >
                      Đã khóa
                    </Text>
                  </TactilePressable>
                  <TactilePressable
                    minTouchTarget
                    style={[styles.pill, roleFilter === 'admin' && styles.pillActive]}
                    onPress={() => {
                      setRoleFilter(roleFilter === 'admin' ? 'all' : 'admin');
                      setUserPage(1);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Lọc quản trị viên"
                    accessibilityState={{ selected: roleFilter === 'admin' }}
                  >
                    <Text style={[styles.pillText, roleFilter === 'admin' && styles.pillTextActive]}>
                      Admin
                    </Text>
                  </TactilePressable>
                </ScrollView>
              </View>
            </View>

            {renderErrorBanner(usersError, () => loadUsers(userPage))}

            {isLoadingUsers && users.length === 0 ? (
              <ActivityIndicator size="large" color={COLORS.plumLight} style={styles.loader} />
            ) : (
              <FlatList
                data={users}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                refreshControl={
                  <RefreshControl
                    refreshing={isLoadingUsers}
                    onRefresh={() => loadUsers(userPage)}
                    tintColor={COLORS.plumLight}
                  />
                }
                ListEmptyComponent={
                  !usersError ? (
                    <SurfaceCard variant="dark" padding="lg" style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>Không tìm thấy người dùng phù hợp</Text>
                      <Text style={styles.emptySub}>
                        Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm.
                      </Text>
                    </SurfaceCard>
                  ) : undefined
                }
                ListFooterComponent={
                  userTotalPages > 1 ? (
                    <View style={styles.paginationRow}>
                      <TactilePressable
                        minTouchTarget
                        disabled={userPage <= 1}
                        onPress={() => setUserPage((p) => Math.max(1, p - 1))}
                        style={[styles.pageBtn, userPage <= 1 && styles.actionDisabled]}
                        accessibilityRole="button"
                        accessibilityLabel="Trang trước"
                      >
                        <ChevronLeft size={16} color={COLORS.textOnDark} />
                      </TactilePressable>
                      <Text style={styles.pageText}>
                        Trang {userPage} / {userTotalPages} ({userTotal} tài khoản)
                      </Text>
                      <TactilePressable
                        minTouchTarget
                        disabled={userPage >= userTotalPages}
                        onPress={() => setUserPage((p) => Math.min(userTotalPages, p + 1))}
                        style={[styles.pageBtn, userPage >= userTotalPages && styles.actionDisabled]}
                        accessibilityRole="button"
                        accessibilityLabel="Trang sau"
                      >
                        <ChevronRight size={16} color={COLORS.textOnDark} />
                      </TactilePressable>
                    </View>
                  ) : undefined
                }
                renderItem={({ item }) => {
                  const isCurrentAdmin = item.id === currentUser?.id;
                  const isLocked = item.status === 'locked';
                  const isAdmin = item.role === 'admin';

                  return (
                    <SurfaceCard variant="dark" padding="md" style={styles.userCard}>
                      <View style={styles.userHeader}>
                        <View style={styles.userAvatar}>
                          <Text style={styles.userAvatarText}>
                            {(item.username || item.email || 'U')[0].toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.userInfo}>
                          <View style={styles.userNameRow}>
                            <Text style={styles.userUsername}>{item.username || 'Không tên'}</Text>
                            {isCurrentAdmin && <Text style={styles.youBadge}>(Bạn)</Text>}
                          </View>
                          <Text style={styles.userEmail}>{item.email}</Text>
                          {item.phone ? <Text style={styles.userPhone}>{item.phone}</Text> : null}
                        </View>

                        <View style={styles.badgeCol}>
                          <View style={[styles.roleBadge, isAdmin ? styles.roleAdmin : styles.roleUser]}>
                            <Text
                              style={[
                                styles.roleText,
                                { color: isAdmin ? COLORS.info : COLORS.textOnDarkMuted },
                              ]}
                            >
                              {isAdmin ? 'Admin' : 'User'}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.statusBadge,
                              isLocked ? styles.statusLocked : styles.statusActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusText,
                                { color: isLocked ? COLORS.red : COLORS.green },
                              ]}
                            >
                              {isLocked ? 'Đã khóa' : 'Hoạt động'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <View style={styles.userActions}>
                        <View style={styles.flexOne}>
                          <TactilePressable
                            minTouchTarget
                            style={[
                              styles.actionBtn,
                              isLocked ? styles.actionUnlock : styles.actionLock,
                              isCurrentAdmin && styles.actionDisabled,
                            ]}
                            disabled={isCurrentAdmin}
                            onPress={() => handleToggleStatus(item)}
                            accessibilityRole="button"
                            accessibilityLabel={isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                          >
                            {isLocked ? (
                              <Unlock size={14} color={COLORS.green} />
                            ) : (
                              <Lock size={14} color={COLORS.red} />
                            )}
                            <Text
                              style={[
                                styles.actionBtnText,
                                { color: isLocked ? COLORS.green : COLORS.red },
                              ]}
                            >
                              {isLocked ? 'Mở khóa' : 'Khóa'}
                            </Text>
                          </TactilePressable>
                        </View>

                        <View style={styles.flexOne}>
                          <TactilePressable
                            minTouchTarget
                            style={[
                              styles.actionBtn,
                              styles.actionRole,
                              isCurrentAdmin && styles.actionDisabled,
                            ]}
                            disabled={isCurrentAdmin}
                            onPress={() => handleToggleRole(item)}
                            accessibilityRole="button"
                            accessibilityLabel={isAdmin ? 'Hạ xuống User' : 'Nâng thành Admin'}
                          >
                            {isAdmin ? (
                              <UserX size={14} color={COLORS.textOnDarkMuted} />
                            ) : (
                              <UserCheck size={14} color={COLORS.plumLight} />
                            )}
                            <Text
                              style={[
                                styles.actionBtnText,
                                { color: isAdmin ? COLORS.textOnDarkMuted : COLORS.textOnDark },
                              ]}
                            >
                              {isAdmin ? 'Hạ xuống User' : 'Nâng thành Admin'}
                            </Text>
                          </TactilePressable>
                        </View>
                      </View>
                    </SurfaceCard>
                  );
                }}
              />
            )}
          </View>
        )}

        {/* TAB 3: CATEGORY MANAGEMENT */}
        {activeTab === 'categories' && (
          <View style={styles.flexOne}>
            <View style={styles.categorySubTabsWrap}>
              <AnimatedSegmentedTabs<CategoryTabType>
                variant="dark"
                compact
                value={categoryType}
                onChange={setCategoryType}
                options={CATEGORY_TABS}
              />
            </View>

            <View style={styles.catHeaderAction}>
              <Text style={styles.catCountText}>
                {categories.filter((c) => c.type === categoryType).length} danh mục hệ thống mặc định
              </Text>
              <TactileButton
                label="Thêm mới"
                variant="primary"
                size="md"
                leftIcon={<Plus size={16} color={COLORS.white} />}
                onPress={openCreateCategoryModal}
                accessibilityLabel="Thêm mới danh mục hệ thống"
                style={styles.addCatBtn}
              />
            </View>

            {renderErrorBanner(categoriesError, loadCategories)}

            {isLoadingCategories && categories.length === 0 ? (
              <ActivityIndicator size="large" color={COLORS.plumLight} style={styles.loader} />
            ) : (
              <FlatList
                data={categories.filter((c) => c.type === categoryType)}
                keyExtractor={(item) => item._id}
                contentContainerStyle={styles.listContent}
                refreshControl={
                  <RefreshControl
                    refreshing={isLoadingCategories}
                    onRefresh={loadCategories}
                    tintColor={COLORS.plumLight}
                  />
                }
                ListEmptyComponent={
                  !categoriesError ? (
                    <SurfaceCard variant="dark" padding="lg" style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>Chưa có danh mục hệ thống</Text>
                      <Text style={styles.emptySub}>
                        Bấm Thêm mới để tạo danh mục mặc định cho toàn bộ người dùng.
                      </Text>
                    </SurfaceCard>
                  ) : undefined
                }
                renderItem={({ item }) => {
                  const CatIcon = resolveIcon(item.icon);
                  return (
                    <SurfaceCard variant="dark" padding="md" style={styles.catCard}>
                      <View style={[styles.catIconWrap, { backgroundColor: `${item.color}24` }]}>
                        <CatIcon size={20} color={item.color} />
                      </View>
                      <View style={styles.catInfo}>
                        <Text style={styles.catName}>{item.name}</Text>
                        <Text style={styles.catDefaultBadge}>
                          Mặc định hệ thống • {item.color}
                        </Text>
                      </View>
                      <View style={styles.catRowActions}>
                        <TactilePressable
                          minTouchTarget
                          style={styles.catEditBtn}
                          onPress={() => openEditCategoryModal(item)}
                          accessibilityRole="button"
                          accessibilityLabel={`Sửa danh mục ${item.name}`}
                        >
                          <Pencil size={16} color={COLORS.textOnDark} />
                        </TactilePressable>
                        <TactilePressable
                          minTouchTarget
                          style={styles.catDeleteBtn}
                          onPress={() => handleDeleteCategory(item)}
                          accessibilityRole="button"
                          accessibilityLabel={`Xóa danh mục ${item.name}`}
                        >
                          <Trash2 size={17} color={COLORS.red} />
                        </TactilePressable>
                      </View>
                    </SurfaceCard>
                  );
                }}
              />
            )}
          </View>
        )}

        {/* TAB 4: CHATBOT GOVERNANCE & RULES */}
        {activeTab === 'chatbot' && (
          <ScrollView
            contentContainerStyle={styles.tabScroll}
            refreshControl={
              <RefreshControl
                refreshing={isLoadingChatbot}
                onRefresh={loadChatbotOverview}
                tintColor={COLORS.plumLight}
              />
            }
          >
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Giám sát & Quy tắc Chatbot AI</Text>
              <TactilePressable
                minTouchTarget
                onPress={loadChatbotOverview}
                style={styles.refreshBtn}
                accessibilityRole="button"
                accessibilityLabel="Làm mới cấu hình Chatbot"
              >
                <RefreshCw size={18} color={COLORS.textOnDark} />
              </TactilePressable>
            </View>

            {renderErrorBanner(chatbotError, loadChatbotOverview)}

            {isLoadingChatbot && !chatbotOverview ? (
              <ActivityIndicator size="large" color={COLORS.plumLight} style={styles.loader} />
            ) : chatbotOverview && policyDraft ? (
              <>
                <SurfaceCard variant="dark" padding="lg" style={styles.infoBox}>
                  <View style={styles.aiStatusHeader}>
                    <View style={styles.aiBadgeIcon}>
                      <Sparkles size={16} color={COLORS.textOnDark} />
                    </View>
                    <View style={styles.flexOne}>
                      <Text style={styles.infoTitle}>Trạng thái vận hành AI</Text>
                      <Text style={styles.metricSub}>
                        Model: {chatbotOverview.status.modelName}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        chatbotOverview.status.aiConfigured
                          ? styles.statusActive
                          : styles.statusLocked,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          {
                            color: chatbotOverview.status.aiConfigured
                              ? COLORS.green
                              : COLORS.red,
                          },
                        ]}
                      >
                        {chatbotOverview.status.aiConfigured ? 'Sẵn sàng' : 'Chưa cấu hình'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Tổng phiên hỏi đáp:</Text>
                    <Text style={[styles.infoVal, TYPOGRAPHY.tabularNum]}>
                      {chatbotOverview.stats.totalConversations} phiên
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Hoạt động 24 giờ qua:</Text>
                    <Text style={[styles.infoVal, TYPOGRAPHY.tabularNum]}>
                      {chatbotOverview.stats.conversations24h} phiên
                    </Text>
                  </View>
                  <View style={[styles.infoRow, styles.infoRowLast]}>
                    <Text style={styles.infoLabel}>Bản nháp (Chờ / Đã lưu / Hủy):</Text>
                    <Text style={[styles.infoVal, TYPOGRAPHY.tabularNum]}>
                      {chatbotOverview.stats.pendingActions} /{' '}
                      {chatbotOverview.stats.confirmedActions} /{' '}
                      {chatbotOverview.stats.cancelledActions}
                    </Text>
                  </View>
                </SurfaceCard>

                <SurfaceCard variant="dark" padding="lg" style={styles.infoBox}>
                  <Text style={styles.infoTitle}>Công tắc Quyền & Giới hạn (Runtime Policy)</Text>

                  <View style={styles.policyToggleRow}>
                    <View style={styles.flexOne}>
                      <Text style={styles.policyTitle}>Kích hoạt trợ lý Chiikawa AI</Text>
                      <Text style={styles.policySub}>Cho phép người dùng cá nhân gửi câu hỏi</Text>
                    </View>
                    <TactileToggleSwitch
                      checked={policyDraft.enabled}
                      label="Kích hoạt trợ lý Chiikawa AI"
                      onChange={() =>
                        setPolicyDraft((p) => (p ? { ...p, enabled: !p.enabled } : p))
                      }
                    />
                  </View>

                  <View style={styles.policyToggleRow}>
                    <View style={styles.flexOne}>
                      <Text style={styles.policyTitle}>Quét ảnh hóa đơn (Bill OCR)</Text>
                      <Text style={styles.policySub}>Cho phép đính kèm ảnh hóa đơn để phân tích</Text>
                    </View>
                    <TactileToggleSwitch
                      checked={policyDraft.allowBillOcr}
                      label="Quét ảnh hóa đơn"
                      onChange={() =>
                        setPolicyDraft((p) => (p ? { ...p, allowBillOcr: !p.allowBillOcr } : p))
                      }
                    />
                  </View>

                  <View style={styles.policyToggleRow}>
                    <View style={styles.flexOne}>
                      <Text style={styles.policyTitle}>Đề xuất nháp giao dịch</Text>
                      <Text style={styles.policySub}>Vẫn yêu cầu người dùng bấm Xác nhận</Text>
                    </View>
                    <TactileToggleSwitch
                      checked={policyDraft.allowDraftTransactions}
                      label="Đề xuất nháp giao dịch"
                      onChange={() =>
                        setPolicyDraft((p) =>
                          p ? { ...p, allowDraftTransactions: !p.allowDraftTransactions } : p
                        )
                      }
                    />
                  </View>

                  <View style={styles.policyToggleRow}>
                    <View style={styles.flexOne}>
                      <Text style={styles.policyTitle}>Đề xuất nháp ngân sách</Text>
                      <Text style={styles.policySub}>Cho phép lập đề xuất hạn mức tháng</Text>
                    </View>
                    <TactileToggleSwitch
                      checked={policyDraft.allowDraftBudgets}
                      label="Đề xuất nháp ngân sách"
                      onChange={() =>
                        setPolicyDraft((p) =>
                          p ? { ...p, allowDraftBudgets: !p.allowDraftBudgets } : p
                        )
                      }
                    />
                  </View>

                  <View style={styles.quotaRow}>
                    <View style={styles.flexOne}>
                      <Text style={styles.policyTitle}>Tin nhắn / phút</Text>
                      <TextInput
                        keyboardType="numeric"
                        style={styles.quotaInput}
                        value={String(policyDraft.messageQuotaPerMinute)}
                        onChangeText={(val) => {
                          const num = parseInt(val.replace(/[^\d]/g, ''), 10) || 1;
                          setPolicyDraft((p) =>
                            p ? { ...p, messageQuotaPerMinute: Math.min(60, Math.max(1, num)) } : p
                          );
                        }}
                      />
                    </View>
                    <View style={styles.flexOne}>
                      <Text style={styles.policyTitle}>Xác nhận / phút</Text>
                      <TextInput
                        keyboardType="numeric"
                        style={styles.quotaInput}
                        value={String(policyDraft.actionQuotaPerMinute)}
                        onChangeText={(val) => {
                          const num = parseInt(val.replace(/[^\d]/g, ''), 10) || 1;
                          setPolicyDraft((p) =>
                            p ? { ...p, actionQuotaPerMinute: Math.min(120, Math.max(1, num)) } : p
                          );
                        }}
                      />
                    </View>
                  </View>

                  <TactileButton
                    label={isSavingPolicy ? 'Đang lưu...' : 'Lưu quy tắc & hạn mức'}
                    variant="primary"
                    fullWidth
                    loading={isSavingPolicy}
                    onPress={handleSaveChatbotPolicy}
                    style={styles.modalConfirmBtn}
                  />
                </SurfaceCard>

                <SurfaceCard variant="dark" padding="lg" style={styles.infoBox}>
                  <Text style={styles.infoTitle}>Ma trận Phân quyền RBAC</Text>
                  {Object.entries(chatbotOverview.roleMatrix || {}).map(([roleKey, info]) => (
                    <View key={roleKey} style={styles.ruleItem}>
                      <View style={styles.ruleHeaderRow}>
                        <Text style={styles.ruleTitle}>{info.label}</Text>
                        <Text style={styles.roleTagText}>{roleKey.toUpperCase()}</Text>
                      </View>
                      <Text style={styles.ruleDesc}>
                        Hỏi đáp: {info.canChat ? 'Có' : 'Không'} • Tạo nháp:{' '}
                        {info.canDraftWrite ? 'Có' : 'Không'} • Xem user khác: Không
                      </Text>
                    </View>
                  ))}
                </SurfaceCard>

                <SurfaceCard variant="dark" padding="lg" style={styles.infoBox}>
                  <Text style={styles.infoTitle}>Bộ Quy tắc An toàn & Guardrails</Text>
                  {(chatbotOverview.rules || []).map((rule) => (
                    <View key={rule.id} style={styles.ruleItem}>
                      <Text style={styles.ruleTitle}>{rule.title}</Text>
                      <Text style={styles.ruleDesc}>{rule.description}</Text>
                    </View>
                  ))}
                </SurfaceCard>
              </>
            ) : null}
          </ScrollView>
        )}
      </View>

      {/* Modal Add / Edit Category */}
      <ModalSheetFrame
        visible={showCategoryModal}
        variant="dark"
        title={editingCategory ? 'Sửa Danh Mục Hệ Thống' : 'Thêm Danh Mục Hệ Thống Mới'}
        subtitle="Áp dụng đồng bộ màu sắc & biểu tượng cho toàn hệ thống"
        onClose={() => setShowCategoryModal(false)}
        footer={
          <View style={styles.modalBtnRow}>
            <View style={styles.flexOne}>
              <TactileButton
                label="Hủy"
                variant="dark"
                fullWidth
                onPress={() => setShowCategoryModal(false)}
              />
            </View>
            <View style={styles.flexOne}>
              <TactileButton
                label={editingCategory ? 'Lưu thay đổi' : 'Thêm danh mục'}
                variant="primary"
                fullWidth
                loading={isSavingCategory}
                onPress={handleSaveCategory}
                style={styles.modalConfirmBtn}
              />
            </View>
          </View>
        }
      >
        <View style={styles.previewBanner}>
          <View style={[styles.catIconWrap, { backgroundColor: `${catColorInput}28` }]}>
            <PreviewModalIcon size={20} color={catColorInput} />
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.previewTitle}>{catNameInput.trim() || 'Tên danh mục mới'}</Text>
            <Text style={styles.previewSub}>
              {(editingCategory?.type || categoryType) === 'expense' ? 'Chi tiêu' : 'Thu nhập'} •{' '}
              {catIconInput} • {catColorInput}
            </Text>
          </View>
        </View>

        <Text style={styles.inputLabel}>Tên danh mục:</Text>
        <TextInput
          style={styles.textInput}
          placeholder="Ví dụ: Bảo hiểm, Quà tặng..."
          placeholderTextColor={COLORS.textOnDarkMuted}
          value={catNameInput}
          onChangeText={setCatNameInput}
        />

        <Text style={styles.inputLabel}>Chọn màu sắc:</Text>
        <View style={styles.paletteRow}>
          {PALETTE.map((color) => {
            const selected = catColorInput.toUpperCase() === color.toUpperCase();
            return (
              <TactilePressable
                key={color}
                minTouchTarget
                style={styles.colorCircleSlot}
                onPress={() => setCatColorInput(color)}
                accessibilityRole="button"
                accessibilityLabel={`Chọn màu ${color}`}
                accessibilityState={{ selected }}
              >
                <View
                  style={[
                    styles.colorCircle,
                    { backgroundColor: color },
                    selected && styles.colorSelected,
                  ]}
                >
                  {selected && <Check size={14} strokeWidth={3} color={COLORS.white} />}
                </View>
              </TactilePressable>
            );
          })}
        </View>

        <Text style={styles.inputLabel}>Chọn biểu tượng:</Text>
        <View style={styles.adminIconGrid}>
          {CATEGORY_ICON_POOL.map((item) => {
            const Ico = item.icon;
            const selected = catIconInput === item.id;
            return (
              <TactilePressable
                key={item.id}
                onPress={() => setCatIconInput(item.id)}
                style={[
                  styles.adminIconCell,
                  selected && { backgroundColor: catColorInput, borderColor: COLORS.textOnDark },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Biểu tượng ${item.label}`}
                accessibilityState={{ selected }}
              >
                <Ico
                  size={18}
                  color={selected ? COLORS.white : COLORS.textOnDarkMuted}
                />
              </TactilePressable>
            );
          })}
        </View>
      </ModalSheetFrame>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surfaceDark,
  },
  flexOne: {
    flex: 1,
  },
  loader: {
    marginTop: 40,
  },
  listContent: {
    padding: SPACING.lg,
  },
  header: {
    backgroundColor: COLORS.surfaceDark,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.plumAccent,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
    alignSelf: 'flex-start',
    gap: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  adminBadgeText: {
    color: COLORS.textOnDark,
    fontSize: 12,
    fontWeight: '700',
  },
  headerTitle: {
    color: COLORS.textOnDark,
    fontSize: 20,
    fontWeight: '800',
  },
  headerSub: {
    color: COLORS.textOnDarkMuted,
    fontSize: 13,
    marginTop: 2,
  },
  adminName: {
    color: COLORS.plumLight,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  modeSwitchBtn: {
    paddingHorizontal: SPACING.md,
  },
  logoutBtn: {
    width: 44,
    height: 44,
    backgroundColor: COLORS.redSoft,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBarWrap: {
    backgroundColor: COLORS.surfaceDark,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceDarkBorder,
  },
  content: {
    flex: 1,
    backgroundColor: COLORS.surfaceDark,
  },
  tabScroll: {
    padding: SPACING.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textOnDark,
  },
  refreshBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceDarkElevated,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    marginBottom: SPACING.md,
    borderColor: COLORS.red,
    gap: SPACING.sm,
  },
  errorBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.redBorder,
    fontWeight: '600',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  metricCard: {
    width: '48%',
    borderLeftWidth: 4,
  },
  metricLabel: {
    fontSize: 12,
    color: COLORS.textOnDarkMuted,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textOnDark,
  },
  metricSub: {
    fontSize: 11,
    color: COLORS.textOnDarkMuted,
    marginTop: SPACING.xs,
  },
  infoBox: {
    marginBottom: SPACING.md,
  },
  infoTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnDark,
    marginBottom: SPACING.md,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceDarkBorder,
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoLabel: {
    fontSize: 13,
    color: COLORS.textOnDarkMuted,
  },
  infoVal: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  userFilterBox: {
    backgroundColor: COLORS.surfaceDarkElevated,
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceDarkBorder,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceDark,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    minHeight: 44,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textOnDark,
  },
  filterRow: {
    flexDirection: 'row',
  },
  pill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceDarkCard,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
    marginRight: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: COLORS.plumAccent,
    borderColor: COLORS.plumLight,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
  },
  pillTextActive: {
    color: COLORS.textOnDark,
    fontWeight: '700',
  },
  userCard: {
    marginBottom: SPACING.md,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22 /* circle */,
    backgroundColor: COLORS.plumAccent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  userAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  userUsername: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  youBadge: {
    fontSize: 11,
    color: COLORS.plumLight,
    fontWeight: '700',
  },
  userEmail: {
    fontSize: 13,
    color: COLORS.textOnDarkMuted,
    marginTop: 2,
  },
  userPhone: {
    fontSize: 11,
    color: COLORS.textOnDarkMuted,
    marginTop: 2,
  },
  badgeCol: {
    alignItems: 'flex-end',
    gap: SPACING.xs,
  },
  roleBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
  },
  roleAdmin: {
    backgroundColor: COLORS.infoSoft,
  },
  roleUser: {
    backgroundColor: COLORS.surfaceDarkElevated,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
  },
  statusActive: {
    backgroundColor: COLORS.greenSoft,
  },
  statusLocked: {
    backgroundColor: COLORS.redSoft,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  userActions: {
    flexDirection: 'row',
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceDarkBorder,
    gap: SPACING.sm,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.sm,
    gap: SPACING.xs,
  },
  actionLock: {
    backgroundColor: COLORS.redSoft,
  },
  actionUnlock: {
    backgroundColor: COLORS.greenSoft,
  },
  actionRole: {
    backgroundColor: COLORS.surfaceDarkElevated,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
  },
  actionDisabled: {
    opacity: 0.4,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
  },
  pageBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceDarkCard,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
  },
  emptyCard: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textOnDarkMuted,
    textAlign: 'center',
  },
  categorySubTabsWrap: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },
  catHeaderAction: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xs,
    gap: SPACING.sm,
  },
  catCountText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textOnDarkMuted,
    fontWeight: '600',
  },
  addCatBtn: {
    backgroundColor: COLORS.plumAccent,
    borderColor: COLORS.plumLight,
  },
  catCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  catIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20 /* circle */,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  catInfo: {
    flex: 1,
    minWidth: 0,
  },
  catName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  catDefaultBadge: {
    fontSize: 11,
    color: COLORS.textOnDarkMuted,
    marginTop: 2,
  },
  catRowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  catEditBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceDarkElevated,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catDeleteBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  aiBadgeIcon: {
    width: 36,
    height: 36,
    borderRadius: 18 /* circle */,
    backgroundColor: COLORS.plumAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  policyToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceDarkBorder,
  },
  policyTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  policySub: {
    fontSize: 11.5,
    color: COLORS.textOnDarkMuted,
    marginTop: 2,
  },
  quotaRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.md,
    marginBottom: SPACING.lg,
  },
  quotaInput: {
    marginTop: SPACING.xs,
    backgroundColor: COLORS.surfaceDarkElevated,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    minHeight: 44,
    color: COLORS.textOnDark,
    fontSize: 14,
    fontWeight: '700',
  },
  ruleItem: {
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceDarkBorder,
  },
  ruleHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ruleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  roleTagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.plumLight,
  },
  ruleDesc: {
    fontSize: 12,
    color: COLORS.textOnDarkMuted,
    marginTop: 2,
    lineHeight: 17,
  },
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceDarkElevated,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  previewSub: {
    fontSize: 11.5,
    color: COLORS.textOnDarkMuted,
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnDark,
    marginBottom: SPACING.xs,
  },
  textInput: {
    backgroundColor: COLORS.surfaceDarkElevated,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    minHeight: 44,
    fontSize: 14,
    color: COLORS.textOnDark,
    marginBottom: SPACING.lg,
  },
  paletteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  colorCircleSlot: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircle: {
    width: 32,
    height: 32,
    borderRadius: 16 /* circle */,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorSelected: {
    borderWidth: 3,
    borderColor: COLORS.textOnDark,
  },
  adminIconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  adminIconCell: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceDarkElevated,
    borderWidth: 1,
    borderColor: COLORS.surfaceDarkBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  modalConfirmBtn: {
    backgroundColor: COLORS.plumAccent,
    borderColor: COLORS.plumLight,
  },
});
