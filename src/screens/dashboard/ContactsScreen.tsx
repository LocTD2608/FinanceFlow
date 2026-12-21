import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, ChevronRight, Plus, Search, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LavenderAuroraBackdrop } from '../../components/LavenderAuroraBackdrop';
import { TactilePressable } from '../../components/Motion';
import { ScrollableBottomSheet } from '../../components/ScrollableBottomSheet';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useFinanceStore } from '../../store/useFinanceStore';
import type { QuickContact } from '../../types/finance';

export const handleSelectContact = (
  s: ReturnType<typeof useFinanceStore.getState>,
  c: QuickContact,
  token?: string | null
) => {
  s.setField('recipientStkInput', c.handle);
  s.setField('recipientError', '');
  if (token) {
    s.setField('verifiedRecipient', null);
    s.setField('selectedRecipientBankId', null);
    void s.verifyRecipientAccount(c.handle);
  } else {
    s.setField('verifiedRecipient', { name: c.name, stk: c.handle, tag: c.tag });
  }
  s.setActiveScreen('12_transfer');
};

export const ContactsScreen: React.FC = () => {
  const s = useFinanceStore();
  const token = useAuthStore((st) => st.token);
  const insets = useSafeAreaInsets();

  const q = s.contactSearch.trim().toLowerCase();
  const filteredContacts = q
    ? s.quickContacts.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.handle.toLowerCase().includes(q) ||
          c.tag.toLowerCase().includes(q)
      )
    : s.quickContacts;

  return (
    <View style={styles.root}>
      <LavenderAuroraBackdrop />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) + 12 }]}>
        <View style={styles.navRow}>
          <TactilePressable
            minTouchTarget
            onPress={() => s.setActiveScreen('05_home')}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            accessibilityRole="button"
            accessibilityLabel="Quay lại Trang chủ"
          >
            <ArrowLeft size={17} color={COLORS.plumDark} />
          </TactilePressable>
          <Text style={styles.headerTitle}>Người nhận đã lưu</Text>
          <TactilePressable
            minTouchTarget
            onPress={() => {
              s.setField('newContactName', '');
              s.setField('newContactStk', '');
              s.setField('newContactTag', 'Bạn bè');
              s.setField('verifiedNewContact', null);
              s.setField('newContactStkError', '');
              s.setField('showAddContactModal', true);
            }}
            style={[styles.orbBtn, s.elevated && SHADOWS.glassOrb]}
            accessibilityRole="button"
            accessibilityLabel="Thêm người nhận mới"
          >
            <Plus size={17} color={COLORS.plumDark} />
          </TactilePressable>
        </View>

        <View style={[styles.searchBar, s.elevated && SHADOWS.glassOrb]}>
          <Search size={15} color={COLORS.textMuted} />
          <TextInput
            value={s.contactSearch}
            onChangeText={(t) => s.setField('contactSearch', t)}
            placeholder="Tìm tên gợi nhớ, STK hoặc nhóm..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {!!s.contactSearch && (
            <TactilePressable
              onPress={() => s.setField('contactSearch', '')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Xóa tìm kiếm"
            >
              <X size={14} color={COLORS.textMuted} />
            </TactilePressable>
          )}
        </View>
      </View>

      <ScrollableBottomSheet
        elevated={s.elevated}
        resetKey={s.activeScreen}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 112 }}
      >
        {s.quickContacts.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyText, { textAlign: 'center' }]}>
              Chưa có người nhận đã lưu — bấm + để tra cứu theo STK / Email / SĐT thật
            </Text>
          </View>
        ) : filteredContacts.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>Không tìm thấy người nhận phù hợp.</Text>
          </View>
        ) : (
          filteredContacts.map((c, idx) => (
            <TactilePressable
              key={c.id}
              onLongPress={() =>
                s.setField('contextMenuItem', {
                  id: c.id,
                  kind: 'contact',
                  title: c.name,
                  subtitle: `STK: ${c.handle} • ${c.tag}`,
                  stk: c.handle,
                  tag: c.tag,
                  amount: 0,
                  iconKey: 'user',
                  iconBg: COLORS.bgChip,
                  iconColor: COLORS.plumDark,
                })
              }
              onPress={() => handleSelectContact(s, c, token)}
              style={[styles.contactRow, idx > 0 && styles.hairlineTop]}
              accessibilityRole="button"
              accessibilityLabel={`Chuyển tiền tới ${c.name}`}
            >
              <View style={styles.rowLeft}>
                <View style={styles.avatar}>
                  <Text style={styles.initials}>{c.initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.name}>
                    {c.name}
                  </Text>
                  <Text numberOfLines={1} style={styles.sub}>
                    STK: {c.handle} • {c.tag}
                  </Text>
                </View>
              </View>
              <ChevronRight size={15} color={COLORS.textMuted} />
            </TactilePressable>
          ))
        )}
      </ScrollableBottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgApp,
  },
  header: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.lg,
    zIndex: 10,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  orbBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  searchBar: {
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.surfaceGlassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  emptyWrap: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
  },
  contactRow: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  hairlineTop: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.bgBorder,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.plumDark,
  },
  name: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  sub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
