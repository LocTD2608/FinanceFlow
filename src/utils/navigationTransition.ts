import type { ScreenId } from '../types/finance';

export type TransitionKind = 'tab' | 'subtab' | 'push' | 'pop' | 'modal' | 'none';
export type TransitionDirection = 'left' | 'right' | 'up' | 'none';

export const PRIMARY_TAB_INDEX: Partial<Record<ScreenId, number>> = {
  '05_home': 0,
  '25_ai': 1,
  '08_qr_scan': 2,
  '09_qr_amount': 2,
  '10_qr_confirm': 2,
  '11_qr_otp': 2,
  '17_analytics': 3,
  '18_rank_expense': 3,
  '19_rank_category': 3,
  '20_budget_limits': 3,
  '21_category_detail': 3,
  '29_goals': 4,
  '24_goal_add': 4,
  '30_goal_detail': 4,
};

export const ANALYTICS_SUBTAB_INDEX: Partial<Record<ScreenId, number>> = {
  '17_analytics': 0,
  '18_rank_expense': 1,
  '19_rank_category': 2,
  '20_budget_limits': 3,
};

export const MODAL_SCREENS: ScreenId[] = [
  '11_qr_otp',
  '13b_transfer_otp',
  '06_budget_form',
  '24_goal_add',
];

const ROOT_SCREENS: ScreenId[] = ['01_welcome', '05_home'];

export function resolveScreenTransition(
  prevScreen: ScreenId | null,
  nextScreen: ScreenId,
  history?: ScreenId[]
): { kind: TransitionKind; direction: TransitionDirection } {
  if (!prevScreen || prevScreen === nextScreen) {
    return { kind: 'none', direction: 'none' };
  }

  if (MODAL_SCREENS.includes(nextScreen)) {
    return { kind: 'modal', direction: 'up' };
  }

  const prevSubtab = ANALYTICS_SUBTAB_INDEX[prevScreen];
  const nextSubtab = ANALYTICS_SUBTAB_INDEX[nextScreen];
  if (prevSubtab !== undefined && nextSubtab !== undefined) {
    return {
      kind: 'subtab',
      direction: nextSubtab > prevSubtab ? 'right' : 'left',
    };
  }

  const prevTab = PRIMARY_TAB_INDEX[prevScreen];
  const nextTab = PRIMARY_TAB_INDEX[nextScreen];
  if (prevTab !== undefined && nextTab !== undefined && prevTab !== nextTab) {
    return {
      kind: 'tab',
      direction: nextTab > prevTab ? 'right' : 'left',
    };
  }

  const historyIdx = history ? history.lastIndexOf(nextScreen) : -1;
  const isEarlierInHistory = Boolean(
    history && historyIdx !== -1 && historyIdx < history.length - 1
  );
  const isReturningToRoot =
    ROOT_SCREENS.includes(nextScreen) && !ROOT_SCREENS.includes(prevScreen);

  if (isEarlierInHistory || isReturningToRoot) {
    return { kind: 'pop', direction: 'left' };
  }

  return { kind: 'push', direction: 'right' };
}
