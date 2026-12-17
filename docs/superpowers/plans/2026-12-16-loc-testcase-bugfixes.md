# FinanceFlow — 47 Loc Testcase Bugfixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all 47 Loc-tagged items from Google Sheet `Test case` (`1b09sqm8CjRnv79LGlgLI1qg-5zJuFVz7RPLc85SAalw`) across Frontend (`C:\BTL-App\FinanceFlow`) and Backend (`C:\BTL-App\FinanceFlow\server`) by addressing their 7 architectural root causes, locked with 1-to-1 regression tests and zero UI-gate regressions.

**Branch:** `feat/ui-motion-design-system` (continuing from `736b1c8`).

## Global Constraints
1. Financial integrity: never refund into an `isArchived: true` wallet; block soft-deleting wallets with `balance > 0`; transfer bank STK only to another active `bank` wallet; preserve KAN-71 (`server/tests/goal.completion.test.js`).
2. 100% Expo Go SDK 58 + React Native Web compatible: no new native npm dependencies; replace web-broken `Alert.alert` confirmations with cross-platform `ConfirmDialogModal`; keep `useNativeDriver: true` + `useReducedMotion()`.
3. Design system gate: keep `node scripts/ui-consistency-gate.mjs --strict` exiting `0` (0 hex violations outside allowlist, 0 non-standard `borderRadius`, 0 missing `constants/theme` imports, `Reduced-motion core: OK`).
4. Dirty tree hygiene: NEVER edit, stage, or commit `app.json`, `package.json`, `eas.json`, `scripts/fix-tests.js`, or unrelated docs. Always `git add -- <explicit task files>`.
5. Zero regressions: `npm run type-check` = 0 errors, Frontend `npm test` = 100% PASS, Backend `cd server; npm test` = 100% PASS.

## Tasks
- [ ] Task 1 (Backend P0): Financial integrity (`wallet.controller.js`, `goal.controller.js`, `goal.routes.js`, `services/chat/actions.js`) + `server/tests/loc.financialIntegrity.test.js`
- [ ] Task 2 (Backend P0): PIN 5-minute lock (`p2p.controller.js`, `security.controller.js`), OTP reset verification endpoint, 2FA persistence (`User.js`, `security.routes.js`, `auth.controller.js`) + `server/tests/loc.securityPinAnd2fa.test.js`
- [ ] Task 3 (Frontend P0): Session isolation (`useAuthStore.ts`, `useFinanceStore.ts`), unique empty STK on WalletSetup, ForgotPin OTP verification, Profile instantAlerts/2FA sync & FaceID login button (`OnboardingScreens.tsx`, `ProfileScreens.tsx`, `ForgotPinModal.tsx`, `api/security.ts`, `api/goal.ts`) + `tests/unit/loc.sessionSecurityAndPin.test.ts`
- [ ] Task 4 (Frontend P1): Remove `15_cash_in` (`CashbookScreens.tsx`, `App.tsx`, `useFinanceStore.ts`, `types/finance.ts`, `HomeScreen.tsx`, `GlobalSearchScreen.tsx`, `seedData.ts`), add `ConfirmDialogModal` (`Primitives.tsx`), replace web-broken `Alert.alert` in `WalletManagementModal.tsx` & `BillRemindersCard.tsx`, add `initialAmount` to `TopupModal.tsx` + `tests/unit/loc.cashInRemovalAndConfirm.test.ts`
- [ ] Task 5 (Frontend P1): App-wide text scale guard (`textScaleGuard.ts`, `App.tsx`), fix `BalanceToastBanner.tsx` & `WalletManagementModal.tsx`/`AnimatedSegmentedTabs.tsx` overflow, add `PanResponder` swipe-to-dismiss to `SpringSheetModal`/`ModalSheetFrame` (`Motion.tsx`, `Primitives.tsx`, `GoalOverdueDecisionModal.tsx`), fix Quick Contacts checkmark clipping (`HomeScreen.tsx`) + `tests/unit/loc.overflowSwipeAndBadge.test.ts`
- [ ] Task 6 (Frontend P1): Inline field validation replacing popups in `QrAmountScreen`, `CashOutScreen`, `GoalAddScreen`, `GoalDetailScreen` (`QrPaymentScreens.tsx`, `CashbookScreens.tsx`, `GoalsScreens.tsx`, `useFinanceStore.ts`) + `tests/unit/loc.inlineValidation.test.ts`
- [ ] Task 7 (FE + BE P1): Deduplicate realtime notifications via `transactionId` (server controllers + `socketService.ts` + `useNotificationStore.ts` + `NotificationsScreen.tsx`), fix phone lookup STK display (`AppPopups.tsx`, `useFinanceStore.ts`), sync `verifyRecipientAccount` & TxHistory filter reset from `ContactsScreen.tsx` & `GlobalSearchScreen.tsx` + `tests/unit/loc.notifContactsSearch.test.ts`
- [ ] Task 8 (Frontend P2): Wire `DynamicQRModal` in `QrPaymentScreens.tsx` (`1.000 - 10.000.000 đ` + clear `X`), real `.png` receipt exporter (`receiptExporter.ts`, `TransferScreens.tsx`), Slink-style `BrandSplashOverlay.tsx` (`App.tsx`) + `tests/unit/loc.qrReceiptSplash.test.ts`
- [ ] Task 9: Final full-suite verification (Frontend + Backend + `--strict` UI gate + Whole-branch review + Expo Web `390x844` visual audit + Push branch)
