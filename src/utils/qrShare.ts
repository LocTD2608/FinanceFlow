import { Platform, Share } from 'react-native';

export interface QrSvgRefLike {
  toDataURL?: (callback: (base64Png: string) => void, options?: { width?: number; height?: number }) => void;
}

export interface ShareQrImageOptions {
  svgRef: QrSvgRefLike | null | undefined;
  filename?: string;
  title?: string;
}

export interface ShareQrImageResult {
  ok: boolean;
  mode: 'web-share' | 'web-download' | 'ios-file-share' | 'android-image-preview' | 'android-saf-save';
  uri?: string;
  error?: string;
}

export function extractQrPngBase64(
  svgRef: QrSvgRefLike | null | undefined
): Promise<string | null> {
  if (!svgRef || typeof svgRef.toDataURL !== 'function') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 2500);

    try {
      svgRef.toDataURL!((raw: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const cleaned = String(raw || '')
          .replace(/^data:image\/png;base64,/i, '')
          .replace(/\s+/g, '');
        resolve(cleaned || null);
      }, { width: 640, height: 640 });
    } catch {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    }
  });
}

/**
 * Xuất mã QR từ SVG sang file ảnh PNG thật và mở bảng chia sẻ / xem ảnh QR trên thiết bị
 * (tương thích 100% với native runtime 1.0.0 đã biên dịch trong APK).
 */
export async function shareQrCodeImage({
  svgRef,
  filename = 'FinanceFlow-MyQR.png',
  title = 'Mã QR nhận tiền FinanceFlow',
}: ShareQrImageOptions): Promise<ShareQrImageResult> {
  const safeName = filename.endsWith('.png') ? filename : `${filename}.png`;
  const base64Png = await extractQrPngBase64(svgRef);

  if (Platform.OS === 'web') {
    if (!base64Png || typeof document === 'undefined') {
      return { ok: false, mode: 'web-download', error: 'Không thể kết xuất ảnh mã QR.' };
    }
    const dataUrl = `data:image/png;base64,${base64Png}`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof fetch === 'function') {
        const resp = await fetch(dataUrl);
        const blob = await resp.blob();
        const webFile = new File([blob], safeName, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [webFile] })) {
          await navigator.share({ title, files: [webFile] });
          return { ok: true, mode: 'web-share', uri: dataUrl };
        }
      }
    } catch {
      // Fall back to direct PNG download if user cancels or browser lacks file share
    }

    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = safeName;
    anchor.style.display = 'none';
    document.body?.appendChild?.(anchor);
    anchor.click();
    document.body?.removeChild?.(anchor);
    return { ok: true, mode: 'web-download', uri: dataUrl };
  }

  if (!base64Png) {
    return {
      ok: false,
      mode: Platform.OS === 'ios' ? 'ios-file-share' : 'android-image-preview',
      error: 'Không thể kết xuất hình ảnh mã QR trên thiết bị.',
    };
  }

  try {
    // expo-file-system v58 đã được autolink sẵn trong APK runtime 1.0.0
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ExpoFs = require('expo-file-system') as {
      File: new (...uris: unknown[]) => {
        uri: string;
        contentUri?: string;
        create: (opts?: { overwrite?: boolean; intermediates?: boolean }) => void;
        write: (content: string, opts?: { encoding?: 'base64' | 'utf8' }) => void;
        canPreview?: (opts?: { mimeType?: string }) => Promise<boolean>;
        preview?: (opts?: { mimeType?: string }) => Promise<void>;
      };
      Paths: { cache: unknown };
    };

    const qrFile = new ExpoFs.File(ExpoFs.Paths.cache, safeName);
    qrFile.create({ overwrite: true, intermediates: true });
    qrFile.write(base64Png, { encoding: 'base64' });

    if (Platform.OS === 'ios') {
      await Share.share({
        title,
        url: qrFile.uri,
      });
      return { ok: true, mode: 'ios-file-share', uri: qrFile.uri };
    }

    // Android: mở trực tiếp file ảnh PNG qua FileProvider (FLAG_GRANT_READ_URI_PERMISSION)
    if (typeof qrFile.preview === 'function') {
      const canOpen =
        typeof qrFile.canPreview === 'function'
          ? await qrFile.canPreview({ mimeType: 'image/png' })
          : true;
      if (canOpen) {
        await qrFile.preview({ mimeType: 'image/png' });
        return {
          ok: true,
          mode: 'android-image-preview',
          uri: qrFile.contentUri || qrFile.uri,
        };
      }
    }

    // Fallback: lưu file PNG qua StorageAccessFramework nếu thiết bị không có trình xem ảnh
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const LegacyFs = require('expo-file-system/legacy') as {
      StorageAccessFramework?: {
        requestDirectoryPermissionsAsync: () => Promise<{ granted: boolean; directoryUri?: string }>;
        createFileAsync: (dirUri: string, name: string, mime: string) => Promise<string>;
      };
      writeAsStringAsync?: (uri: string, data: string, opts: { encoding: string }) => Promise<void>;
      EncodingType?: { Base64: string };
    };

    if (LegacyFs.StorageAccessFramework && LegacyFs.writeAsStringAsync) {
      const perm = await LegacyFs.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (perm.granted && perm.directoryUri) {
        const destUri = await LegacyFs.StorageAccessFramework.createFileAsync(
          perm.directoryUri,
          safeName.replace(/\.png$/i, ''),
          'image/png'
        );
        await LegacyFs.writeAsStringAsync(destUri, base64Png, {
          encoding: LegacyFs.EncodingType?.Base64 || 'base64',
        });
        return { ok: true, mode: 'android-saf-save', uri: destUri };
      }
    }

    return {
      ok: false,
      mode: 'android-image-preview',
      error: 'Thiết bị chưa có ứng dụng hỗ trợ mở hoặc chia sẻ ảnh PNG.',
    };
  } catch (err: unknown) {
    return {
      ok: false,
      mode: Platform.OS === 'ios' ? 'ios-file-share' : 'android-image-preview',
      error: err instanceof Error ? err.message : 'Không thể xuất file ảnh mã QR.',
    };
  }
}
