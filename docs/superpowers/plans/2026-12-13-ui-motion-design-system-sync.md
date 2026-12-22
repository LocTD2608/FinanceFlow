# FinanceFlow UI, Motion Engine & Unified Design System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Synchronize all 43 screen/component files of FinanceFlow onto a single Unified Design Token System (Plum/Lavender/Glass + Dark Plum Executive for Admin), upgrade the Motion Engine with 21st.dev-inspired directional tab/stack transitions and micro-interactions, and enforce TasteSkill anti-slop & reduced-motion rules via an automated gate.

**Architecture:** Extend `src/constants/theme.ts` as the single source of truth (`COLORS`, `RADIUS`, `SPACING`, `TYPOGRAPHY`, `MOTION`, `AURORA_PALETTE`, `SYSTEM_CATEGORY_PALETTE`), build `src/utils/navigationTransition.ts` + `src/components/Motion.tsx` v2 (`useReducedMotion`, directional `ScreenEnterView`, `TactilePressable`, `AnimatedProgressBar`, `ShimmerSkeleton`, `SpringSheetModal`), add `src/components/ui/` (`AnimatedSegmentedTabs`, `CrystalAuraOrb`, `Primitives`), then roll out across core screens, secondary flows, all 13 modals/toasts, and `AdminPortalScreen`, gated by `scripts/ui-consistency-gate.mjs`.

**Tech Stack:** Expo SDK 58 (`~58.0.0`), React Native `0.88.1`, React `19.3.0`, `react-native-web` `0.21.2`, `react-native-svg` `15.16.0`, `lucide-react-native`, Zustand 5, Jest (`jest-expo`), TypeScript 6.

## Global Constraints

1. Preserve FinanceFlow's Plum/Lavender/Glass brand identity (`#FAF8FC`, `#2D2235`, `#5E3D7A`, `#6E4B8E`, `LavenderAuroraBackdrop`). Migrate all off-theme blue/slate screens & modals into this unified Plum/Lavender system (with a cohesive Dark Plum Executive palette for `AdminPortalScreen`).
2. 100% Expo Go SDK 58 + React Native Web compatible: do NOT add any new npm dependencies (no Framer Motion, no WebGL/`ogl`, no Reanimated/Skia native installs). All transform/opacity animations MUST use `useNativeDriver: true`.
3. Anti-Slop discipline (`tasteskill.dev`): no scroll fade-in on list cards, no random blinking/glow clutter, max 2 nested card levels, readable contrast, >= 44x44px touch targets (or `hitSlop`) on primary interactive controls.
4. Reduced Motion first-class: every animated component must read `useReducedMotion()` (`AccessibilityInfo.isReduceMotionEnabled` with safe guard for Jest/Web) and snap immediately to visible resting state (never stuck at `opacity: 0`).
5. Zero business logic / API / store contract regressions: `npm run type-check` = 0 errors, `npm test` = 100% pass (all 22 existing suites + new suites).

## Review Focus

1. Direct `set({ activeScreen })` calls bypassing `setActiveScreen` in `useFinanceStore.ts` — `ScreenEnterView` must still resolve directional motion from `(prevScreenRef, screenKey)`.
2. Reduced Motion stuck hidden — `ScreenEnterView`, `PopInView`, `StaggerItem`, `SpringSheetModal`, `BalanceToastBanner` must snap to visible resting state when `AccessibilityInfo.isReduceMotionEnabled()` returns `true`.
3. Rapid tab switching & `onLayout` `width === 0` on Web — `FloatingBottomNav` and `AnimatedSegmentedTabs` must guard `width > 0` to avoid `NaN` in `translateX`.
4. Native-driver layout crash — `AnimatedProgressBar` must NEVER animate `width` with `useNativeDriver: true`; animate `transform: [{ translateX }, { scaleX }]` instead.
5. SafeArea / BottomNav overlap at `390x844` — `ModalSheetFrame` must respect `useSafeAreaInsets().bottom` and `FloatingBottomNav` must stay hidden on OTP/Onboarding screens.

---

## Tasks
- [ ] Task 1: Unified Design Token System (`src/constants/theme.ts`) & Automated UI Consistency Gate (`scripts/ui-consistency-gate.mjs`)
- [ ] Task 2: Directional Navigation Resolver (`src/utils/navigationTransition.ts`), Motion Engine v2 (`src/components/Motion.tsx`), `useFinanceStore.ts`, `App.tsx`
- [ ] Task 3: 21st.dev Sliding-Pill `FloatingBottomNav.tsx`, `AnimatedSegmentedTabs.tsx` & `CrystalAuraOrb.tsx`
- [ ] Task 4: Shared UI Primitives (`src/components/ui/Primitives.tsx`) & Reduced-Motion Data Components (`MoneyFigure.tsx`, `Charts.tsx`, `ScrollableBottomSheet.tsx`)
- [ ] Task 5: Synchronize Core Screens (`HomeScreen`, `AnalyticsScreens`, `GoalsScreens`, `ChiikawaAiScreen`, `OnboardingScreens`, `NetWorthCard`, `BillRemindersCard`)
- [ ] Task 6: Synchronize Secondary Flows (`MyQRTab`, `DynamicQRModal`, `QrPaymentScreens`, `TransferScreens`, `CashbookScreens`, `BudgetFormScreens`, `ProfileScreens`, `TxHistoryScreen`, `NotificationsScreen`, `ContactsScreen`, `GlobalSearchScreen`)
- [ ] Task 7A: Synchronize Wallet, Topup, Goal Overdue & Calendar Modals (`WalletManagementModal`, `TopupModal`, `GoalOverdueDecisionModal`, `CalendarDatePickerModal`)
- [ ] Task 7B: Synchronize Security/PIN, Auth Modals, Toasts & AppPopups (`PinInputModal`, `PinSetupModal`, `ForgotPinModal`, `ChangePinModal`, `SocialAuthModal`, `ForgotPasswordModal`, `ChangePasswordModal`, `BalanceToastBanner`, `AppPopups`, `TactileToggleSwitch`, `AuthUnderlineField`)
- [ ] Task 8: Synchronize `AdminPortalScreen`, Aurora Tokenization (`LavenderAuroraBackdrop`, `AuthWaveLandscape`), Final Whole-Branch Review, Web `390x844` Audit & Push Branch
