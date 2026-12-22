export function buildDefaultReceiptOcrPrompt(
  wallets: Array<{ id?: string; _id?: string; name: string; type?: string; isArchived?: boolean }>,
  selectedBankWalletId?: string | null
): string {
  const activeWallets = (wallets || []).filter((w) => !w.isArchived);
  const preferred =
    activeWallets.find((w) => (w.id || w._id) === selectedBankWalletId) ||
    activeWallets.find((w) => w.type === 'bank') ||
    activeWallets[0];
  if (preferred?.name) {
    return `Đọc hóa đơn này và tạo luôn bản nháp ghi nhận khoản chi vào ví "${preferred.name}" với danh mục phù hợp giúp mình`;
  }
  return 'Đọc hóa đơn này và tạo luôn bản nháp ghi nhận khoản chi giúp mình';
}
