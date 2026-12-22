import { Platform, Share } from 'react-native';
import { AURORA_PALETTE, COLORS, fmtVND } from '../constants/theme';

export interface ReceiptExportData {
  amount: number;
  recipientName: string;
  recipientStk: string;
  recipientBank: string;
  sourceLabel?: string;
  category?: string;
  txId?: string;
  timestamp?: string;
  note?: string;
  pngBase64?: string;
}

export interface ReceiptExportResult {
  ok: boolean;
  cancelled?: boolean;
  mode: 'web-download' | 'native-file' | 'native-share';
  filename?: string;
  message: string;
}

function formatReceiptTimestamp(timestamp?: string): string {
  if (timestamp && timestamp.trim()) return timestamp.trim();
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}`;
}

function buildSanitizedTxId(txId?: string): string {
  const raw = (txId || '').trim();
  if (!raw) return String(Date.now()).slice(-8);
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(-12) || String(Date.now()).slice(-8);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

export async function exportTransferReceipt(
  data: ReceiptExportData
): Promise<ReceiptExportResult> {
  const displayTimestamp = formatReceiptTimestamp(data.timestamp);
  const safeTxId = buildSanitizedTxId(data.txId);
  const displayTxId = data.txId ? `#${data.txId.slice(-8).toUpperCase()}` : `#${safeTxId.toUpperCase()}`;
  const noteText = data.note?.trim() || 'Chuyển tiền P2P';
  const sourceCategory = `${data.sourceLabel || 'Ví ngân hàng'} • ${data.category || 'Chuyển khoản'}`;

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const filename = `FinanceFlow-Receipt-${safeTxId}.png`;
    const canvas = document.createElement('canvas');
    canvas.width = 780;
    canvas.height = 1040;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Background
      ctx.fillStyle = COLORS.bgApp;
      ctx.fillRect(0, 0, 780, 1040);

      // Plum / Lavender gradient header
      const headerGrad = ctx.createLinearGradient(0, 0, 780, 320);
      headerGrad.addColorStop(0, COLORS.plumDark);
      headerGrad.addColorStop(0.55, COLORS.plumAccent);
      headerGrad.addColorStop(1, AURORA_PALETTE.blobs.lavenderMist);
      ctx.fillStyle = headerGrad;
      ctx.fillRect(0, 0, 780, 300);

      // Brand header text
      ctx.fillStyle = COLORS.white;
      ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FinanceFlow', 390, 86);

      ctx.fillStyle = COLORS.textOnDarkMuted;
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText('BIÊN LAI CHUYỂN TIỀN THÀNH CÔNG', 390, 128);

      // White receipt card
      drawRoundedRect(ctx, 48, 176, 684, 800, 28);
      ctx.fillStyle = COLORS.white;
      ctx.fill();
      ctx.strokeStyle = COLORS.bgBorderStrong;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Amount section
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Số tiền đã chuyển', 390, 240);

      ctx.fillStyle = COLORS.plumDark;
      ctx.font = 'bold 52px system-ui, -apple-system, sans-serif';
      ctx.fillText(`-${fmtVND(data.amount)} ₫`, 390, 304);

      // Divider
      ctx.beginPath();
      ctx.moveTo(88, 344);
      ctx.lineTo(692, 344);
      ctx.strokeStyle = COLORS.bgBorder;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Detail rows
      const rows: Array<[string, string]> = [
        ['Người nhận', data.recipientName || 'Người nhận'],
        ['Ngân hàng nhận', data.recipientBank || 'Ví ngân hàng'],
        ['Số tài khoản / Định danh', data.recipientStk || '—'],
        ['Nguồn tiền & Danh mục', sourceCategory],
        ['Mã giao dịch', displayTxId],
        ['Thời gian', displayTimestamp],
        ['Nội dung', noteText],
      ];

      let rowY = 408;
      for (const [label, value] of rows) {
        ctx.textAlign = 'left';
        ctx.fillStyle = COLORS.textMuted;
        ctx.font = '500 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(label, 88, rowY);

        ctx.textAlign = 'right';
        ctx.fillStyle = COLORS.textPrimary;
        ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
        const truncated = value.length > 34 ? `${value.slice(0, 31)}...` : value;
        ctx.fillText(truncated, 692, rowY);

        rowY += 74;
      }

      // Footer note
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.textSubtle;
      ctx.font = '500 16px system-ui, -apple-system, sans-serif';
      ctx.fillText('Biên lai điện tử được tạo tự động bởi FinanceFlow', 390, 942);
    }

    const dataUrl = canvas.toDataURL('image/png');
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body?.appendChild?.(anchor);
    anchor.click();
    document.body?.removeChild?.(anchor);

    return {
      ok: true,
      mode: 'web-download',
      filename,
      message: 'Đã tải ảnh biên lai PNG về máy!',
    };
  }

  const filename = `FinanceFlow-Receipt-${safeTxId}.png`;
  const formattedSummary = [
    'BIÊN LAI CHUYỂN TIỀN FINANCEFLOW',
    `Số tiền: -${fmtVND(data.amount)} ₫`,
    `Người nhận: ${data.recipientName || 'Người nhận'}`,
    `Ngân hàng nhận: ${data.recipientBank || 'Ví ngân hàng'}`,
    `Số tài khoản: ${data.recipientStk || '—'}`,
    `Nguồn tiền & Danh mục: ${sourceCategory}`,
    `Mã giao dịch: ${displayTxId}`,
    `Thời gian: ${displayTimestamp}`,
    `Nội dung: ${noteText}`,
  ].join('\n');

  const cleanBase64 = (data.pngBase64 || '').replace(/^data:image\/png;base64,/, '').trim();

  if (cleanBase64.length > 0) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const FileSystem = require('expo-file-system/legacy') as {
        cacheDirectory?: string | null;
        EncodingType?: { Base64?: string };
        writeAsStringAsync?: (
          uri: string,
          contents: string,
          options?: { encoding?: string }
        ) => Promise<void>;
        StorageAccessFramework?: {
          requestDirectoryPermissionsAsync: () => Promise<{
            granted: boolean;
            directoryUri?: string;
          }>;
          createFileAsync: (
            parentUri: string,
            fileName: string,
            mimeType: string
          ) => Promise<string>;
        };
      };

      if (
        Platform.OS === 'android' &&
        FileSystem?.StorageAccessFramework?.requestDirectoryPermissionsAsync &&
        FileSystem?.StorageAccessFramework?.createFileAsync &&
        FileSystem?.writeAsStringAsync
      ) {
        const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!perm?.granted || !perm.directoryUri) {
          return {
            ok: false,
            cancelled: true,
            mode: 'native-file',
            message: 'Đã hủy lưu ảnh biên lai.',
          };
        }
        const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(
          perm.directoryUri,
          filename.replace(/\.png$/i, ''),
          'image/png'
        );
        await FileSystem.writeAsStringAsync(fileUri, cleanBase64, {
          encoding: FileSystem.EncodingType?.Base64 || 'base64',
        });
        return {
          ok: true,
          mode: 'native-file',
          filename,
          message: `Đã lưu ảnh biên lai ${filename} vào thiết bị!`,
        };
      }

      if (
        Platform.OS === 'ios' &&
        FileSystem?.cacheDirectory &&
        FileSystem?.writeAsStringAsync
      ) {
        const fileUri = `${FileSystem.cacheDirectory}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, cleanBase64, {
          encoding: FileSystem.EncodingType?.Base64 || 'base64',
        });
        const shareRes = await Share.share({
          title: 'Biên lai chuyển tiền FinanceFlow',
          url: fileUri,
          message: formattedSummary,
        });
        if (shareRes && shareRes.action === Share.dismissedAction) {
          return {
            ok: false,
            cancelled: true,
            mode: 'native-share',
            message: 'Đã hủy lưu ảnh biên lai.',
          };
        }
        return {
          ok: true,
          mode: 'native-file',
          filename,
          message: `Đã lưu / chia sẻ ảnh biên lai ${filename}!`,
        };
      }
    } catch {
      // Fall back to native share if file system module is unavailable
    }
  }

  const shareRes = await Share.share({
    title: 'Biên lai chuyển tiền FinanceFlow',
    message: formattedSummary,
  });

  if (shareRes && shareRes.action === Share.dismissedAction) {
    return {
      ok: false,
      cancelled: true,
      mode: 'native-share',
      message: 'Đã hủy lưu biên lai.',
    };
  }

  return {
    ok: true,
    mode: 'native-share',
    message: 'Đã mở chia sẻ / lưu biên lai giao dịch!',
  };
}
