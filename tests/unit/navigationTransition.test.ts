import {
  ANALYTICS_SUBTAB_INDEX,
  MODAL_SCREENS,
  PRIMARY_TAB_INDEX,
  resolveScreenTransition,
} from '../../src/utils/navigationTransition';

describe('navigationTransition', () => {
  it('exposes primary tab, analytics subtab, and modal screen mappings', () => {
    expect(PRIMARY_TAB_INDEX['05_home']).toBe(0);
    expect(PRIMARY_TAB_INDEX['25_ai']).toBe(1);
    expect(PRIMARY_TAB_INDEX['08_qr_scan']).toBe(2);
    expect(PRIMARY_TAB_INDEX['17_analytics']).toBe(3);
    expect(PRIMARY_TAB_INDEX['29_goals']).toBe(4);

    expect(ANALYTICS_SUBTAB_INDEX).toEqual({
      '17_analytics': 0,
      '18_rank_expense': 1,
      '19_rank_category': 2,
      '20_budget_limits': 3,
    });

    expect(MODAL_SCREENS).toEqual([
      '11_qr_otp',
      '13b_transfer_otp',
      '06_budget_form',
      '24_goal_add',
    ]);
  });

  it('resolves primary tab transitions directionally', () => {
    expect(resolveScreenTransition('05_home', '29_goals')).toEqual({
      kind: 'tab',
      direction: 'right',
    });
    expect(resolveScreenTransition('29_goals', '25_ai')).toEqual({
      kind: 'tab',
      direction: 'left',
    });
    expect(resolveScreenTransition('05_home', '08_qr_scan')).toEqual({
      kind: 'tab',
      direction: 'right',
    });
    expect(resolveScreenTransition('17_analytics', '25_ai')).toEqual({
      kind: 'tab',
      direction: 'left',
    });
  });

  it('resolves analytics subtab transitions directionally', () => {
    expect(resolveScreenTransition('17_analytics', '19_rank_category')).toEqual({
      kind: 'subtab',
      direction: 'right',
    });
    expect(resolveScreenTransition('20_budget_limits', '18_rank_expense')).toEqual({
      kind: 'subtab',
      direction: 'left',
    });
  });

  it('resolves modal screens upward', () => {
    expect(resolveScreenTransition('08_qr_scan', '11_qr_otp')).toEqual({
      kind: 'modal',
      direction: 'up',
    });
    expect(resolveScreenTransition('13_transfer_confirm', '13b_transfer_otp')).toEqual({
      kind: 'modal',
      direction: 'up',
    });
    expect(resolveScreenTransition('05_home', '06_budget_form')).toEqual({
      kind: 'modal',
      direction: 'up',
    });
    expect(resolveScreenTransition('29_goals', '24_goal_add')).toEqual({
      kind: 'modal',
      direction: 'up',
    });
  });

  it('resolves push and pop transitions using root screens and history', () => {
    expect(resolveScreenTransition('05_home', '05c_tx_history')).toEqual({
      kind: 'push',
      direction: 'right',
    });
    expect(resolveScreenTransition('05c_tx_history', '05_home')).toEqual({
      kind: 'pop',
      direction: 'left',
    });
    expect(
      resolveScreenTransition('13_transfer_confirm', '12_transfer', [
        '05_home',
        '12_transfer',
        '13_transfer_confirm',
      ])
    ).toEqual({
      kind: 'pop',
      direction: 'left',
    });
    expect(
      resolveScreenTransition('30_goal_detail', '29_goals', [
        '05_home',
        '29_goals',
        '30_goal_detail',
      ])
    ).toEqual({
      kind: 'pop',
      direction: 'left',
    });
    expect(resolveScreenTransition('29_goals', '30_goal_detail')).toEqual({
      kind: 'push',
      direction: 'right',
    });
  });

  it('returns none when prevScreen is null or unchanged', () => {
    expect(resolveScreenTransition(null, '05_home')).toEqual({
      kind: 'none',
      direction: 'none',
    });
    expect(resolveScreenTransition('05_home', '05_home')).toEqual({
      kind: 'none',
      direction: 'none',
    });
  });
});
