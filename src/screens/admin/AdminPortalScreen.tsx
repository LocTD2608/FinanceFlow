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
  Tag,
} from 'lucide-react-native';
import { useAuthStore } from '../../store/useAuthStore';
import { adminApi, AdminMetrics, SystemCategory } from '../../api/admin';
import { User } from '../../api/auth';
import {
  COLORS,
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  SYSTEM_CATEGORY_PALETTE,
} from '../../constants/theme';
import { TactilePressable } from '../../components/Motion';
import { AnimatedSegmentedTabs } from '../../components/ui/AnimatedSegmentedTabs';
import {
  ModalSheetFrame,
  SurfaceCard,
  TactileButton,
} from '../../components/ui/Primitives';

interface AdminPortalProps {
  onLogout: () => void;
}

type TabType = 'metrics' | 'users' | 'categories';
type CategoryTabType = 'expense' | 'income';

const PALETTE = SYSTEM_CATEGORY_PALETTE;

const MAIN_TABS: Array<{ key: TabType; label: string }> = [
  { key: 'metrics', label: 'Thống kê' },
  { key: 'users', label: 'Người dùng' },
  { key: 'categories', label: 'Danh mục' },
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

  // Users State
  const [users, setUsers] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'user'>('all');

  // Categories State
  const [categories, setCategories] = useState<SystemCategory[]>([]);
  const [categoryType, setCategoryType] = useState<CategoryTabType>('expense');
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon] = useState('tag');
  const [newCatColor, setNewCatColor] = useState<string>(
    SYSTEM_CATEGORY_PALETTE[5] || COLORS.info
  );

  // 1. Fetch Metrics
  const loadMetrics = useCallback(async () => {
    setIsLoadingMetrics(true);
    try {
      const res = await adminApi.getMetrics(token);
      if (res.success && res.metrics) {
        setMetrics(res.metrics);
      }
    } catch (err: any) {
      Alert.alert('Lỗi', err.message || 'Không thể tải thống kê.');
    } finally {
      setIsLoadingMetrics(false);
    }
  }, [token]);

  // 2. Fetch Users
  const loadUsers = useCallback(async () => {
    setIsLoadingUsers(true);
    try {
      const res = await adminApi.getUsers(token, {
        search: searchQuery,
        status: statusFilter,
        role: roleFilter,
      });
      if (res.success) {
        setUsers(res.users);
      }
    } catch (err: any) {
      Alert.alert('Lỗi', err.message || 'Không thể tải danh sách người dùng.');
    } finally {
      setIsLoadingUsers(false);
    }
  }, [token, searchQuery, statusFilter, roleFilter]);

  // 3. Fetch Categories
  const loadCategories = useCallback(async () => {
    setIsLoadingCategories(true);
    try {
      const res = await adminApi.getCategories(token);
      if (res.success) {
        setCategories(res.categories);
      }
    } catch (err: any) {
      Alert.alert('Lỗi', err.message || 'Không thể tải danh mục.');
    } finally {
      setIsLoadingCategories(false);
    }
  }, [token]);

  useEffect(() => {
    if (activeTab === 'metrics') loadMetrics();
    if (activeTab === 'users') loadUsers();
    if (activeTab === 'categories') loadCategories();
  }, [activeTab, loadMetrics, loadUsers, loadCategories]);

  // Toggle user lock/unlock status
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
              loadUsers();
              loadMetrics();
            } else {
              Alert.alert('Thất bại', res.message);
            }
          },
        },
      ]
    );
  };

  // Toggle user role between user and admin
  const handleToggleRole = (targetUser: User) => {
    const isSelf = targetUser.id === currentUser?.id;
    const newRole = targetUser.role === 'admin' ? 'user' : 'admin';

    if (isSelf && newRole === 'user') {
      Alert.alert('Cảnh báo an toàn', 'Bạn không thể tự tước quyền Quản trị viên của chính mình.');
      return;
    }

    const actionText = newRole === 'admin' ? 'nâng cấp thành Quản trị viên' : 'hạ quyền xuống Người dùng';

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
              loadUsers();
              loadMetrics();
            } else {
              Alert.alert('Thất bại', res.message);
            }
          },
        },
      ]
    );
  };

  // Add default system category
  const handleCreateCategory = async () => {
    if (!newCatName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên danh mục.');
      return;
    }
    const res = await adminApi.createCategory(token, {
      name: newCatName.trim(),
      type: categoryType,
      icon: newCatIcon,
      color: newCatColor,
    });
    if (res.success) {
      Alert.alert('Thành công', res.message);
      setShowAddCategoryModal(false);
      setNewCatName('');
      loadCategories();
    } else {
      Alert.alert('Lỗi', res.message);
    }
  };

  // Delete system category
  const handleDeleteCategory = (cat: SystemCategory) => {
    Alert.alert('Xác nhận xóa', `Xóa danh mục mặc định "${cat.name}"?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await adminApi.deleteCategory(token, cat._id);
          if (res.success) {
            Alert.alert('Thành công', res.message);
            loadCategories();
          } else {
            Alert.alert('Lỗi', res.message);
          }
        },
      },
    ]);
  };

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
          {/* Dual-Mode Switcher */}
          <TactileButton
            label="Chế độ User"
            variant="dark"
            size="md"
            leftIcon={<Smartphone size={16} color={COLORS.textOnDark} />}
            onPress={() => setActiveMode('user')}
            accessibilityLabel="Chế độ User"
            style={styles.modeSwitchBtn}
          />

          {/* Logout Button */}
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
          value={activeTab}
          onChange={setActiveTab}
          options={MAIN_TABS}
        />
      </View>

      {/* 3. Tab Content */}
      <View style={styles.content}>
        {/* TAB 1: METRICS */}
        {activeTab === 'metrics' && (
          <ScrollView contentContainerStyle={styles.tabScroll}>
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

            {isLoadingMetrics ? (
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

                {/* Additional Stats */}
                <SurfaceCard variant="dark" padding="lg" style={styles.infoBox}>
                  <Text style={styles.infoTitle}>📊 Thông số Hoạt động</Text>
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
            {/* Search and Filters */}
            <View style={styles.userFilterBox}>
              <View style={styles.searchBar}>
                <Search size={18} color={COLORS.textOnDarkMuted} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Tìm theo email, tên, số điện thoại..."
                  placeholderTextColor={COLORS.textOnDarkMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onSubmitEditing={loadUsers}
                />
              </View>

              <View style={styles.filterRow}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <TactilePressable
                    minTouchTarget
                    style={[styles.pill, statusFilter === 'all' && styles.pillActive]}
                    onPress={() => setStatusFilter('all')}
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
                    onPress={() => setStatusFilter('active')}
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
                    onPress={() => setStatusFilter('locked')}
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
                    onPress={() => setRoleFilter(roleFilter === 'admin' ? 'all' : 'admin')}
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

            {isLoadingUsers ? (
              <ActivityIndicator size="large" color={COLORS.plumLight} style={styles.loader} />
            ) : (
              <FlatList
                data={users}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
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
                          {item.phone ? <Text style={styles.userPhone}>📞 {item.phone}</Text> : null}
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

                      {/* Actions */}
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
                onPress={() => setShowAddCategoryModal(true)}
                accessibilityLabel="Thêm mới danh mục hệ thống"
                style={styles.addCatBtn}
              />
            </View>

            {isLoadingCategories ? (
              <ActivityIndicator size="large" color={COLORS.plumLight} style={styles.loader} />
            ) : (
              <FlatList
                data={categories.filter((c) => c.type === categoryType)}
                keyExtractor={(item) => item._id}
                contentContainerStyle={styles.listContent}
                renderItem={({ item }) => (
                  <SurfaceCard variant="dark" padding="md" style={styles.catCard}>
                    <View style={[styles.catIconWrap, { backgroundColor: `${item.color}20` }]}>
                      <Tag size={20} color={item.color} />
                    </View>
                    <View style={styles.catInfo}>
                      <Text style={styles.catName}>{item.name}</Text>
                      <Text style={styles.catDefaultBadge}>Mặc định hệ thống</Text>
                    </View>
                    <TactilePressable
                      minTouchTarget
                      style={styles.catDeleteBtn}
                      onPress={() => handleDeleteCategory(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Xóa danh mục ${item.name}`}
                    >
                      <Trash2 size={18} color={COLORS.red} />
                    </TactilePressable>
                  </SurfaceCard>
                )}
              />
            )}
          </View>
        )}
      </View>

      {/* Modal Add Category */}
      <ModalSheetFrame
        visible={showAddCategoryModal}
        variant="dark"
        title="Thêm Danh Mục Hệ Thống Mới"
        subtitle="Dành cho tất cả người dùng trong hệ thống"
        onClose={() => setShowAddCategoryModal(false)}
        footer={
          <View style={styles.modalBtnRow}>
            <View style={styles.flexOne}>
              <TactileButton
                label="Hủy"
                variant="dark"
                fullWidth
                onPress={() => setShowAddCategoryModal(false)}
              />
            </View>
            <View style={styles.flexOne}>
              <TactileButton
                label="Thêm danh mục"
                variant="primary"
                fullWidth
                onPress={handleCreateCategory}
                style={styles.modalConfirmBtn}
              />
            </View>
          </View>
        }
      >
        <Text style={styles.inputLabel}>Tên danh mục:</Text>
        <TextInput
          style={styles.textInput}
          placeholder="Ví dụ: Bảo hiểm, Quà tặng..."
          placeholderTextColor={COLORS.textOnDarkMuted}
          value={newCatName}
          onChangeText={setNewCatName}
        />

        <Text style={styles.inputLabel}>Chọn màu sắc:</Text>
        <View style={styles.paletteRow}>
          {PALETTE.map((color) => (
            <TactilePressable
              key={color}
              minTouchTarget
              style={styles.colorCircleSlot}
              onPress={() => setNewCatColor(color)}
              accessibilityRole="button"
              accessibilityLabel={`Chọn màu ${color}`}
              accessibilityState={{ selected: newCatColor === color }}
            >
              <View
                style={[
                  styles.colorCircle,
                  { backgroundColor: color },
                  newCatColor === color && styles.colorSelected,
                ]}
              />
            </TactilePressable>
          ))}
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
  catDeleteBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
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
  },
  colorSelected: {
    borderWidth: 3,
    borderColor: COLORS.textOnDark,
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
