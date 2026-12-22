import { fmtVND } from '../constants/theme';

export const MASKED_BALANCE = '••••••••';

export const formatBalanceValue = (amount: number, hideBalances: boolean): string =>
  hideBalances ? MASKED_BALANCE : fmtVND(amount);

export const formatBalanceWithUnit = (
  amount: number,
  hideBalances: boolean,
  unit = '₫'
): string => (hideBalances ? `${MASKED_BALANCE} ${unit}` : `${fmtVND(amount)} ${unit}`);
