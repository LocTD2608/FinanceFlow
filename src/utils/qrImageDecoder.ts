export type UrlQrScanner = (
  url: string,
  barcodeTypes?: any[]
) => Promise<Array<{ data?: string }>>;

/**
 * Giải mã QR từ ảnh trong thư viện trên cả Mobile (scanFromURLAsync) và Web (BarcodeDetector) (KAN-76).
 */
export async function decodeQrFromImageUri(
  uri: string,
  nativeScanner?: UrlQrScanner
): Promise<string | null> {
  if (!uri) return null;

  if (nativeScanner) {
    try {
      const results = await nativeScanner(uri, ['qr']);
      const hit = results?.find((r) => typeof r?.data === 'string' && r.data.trim().length > 0);
      if (hit?.data) return hit.data;
    } catch {
      // Fallback sang Web BarcodeDetector nếu chạy trên trình duyệt / môi trường không hỗ trợ scanFromURLAsync
    }
  }

  const g: any = typeof globalThis !== 'undefined' ? globalThis : {};
  const Detector = g.BarcodeDetector;
  if (typeof Detector === 'function' && typeof Image !== 'undefined') {
    const img = await new Promise<any>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = uri;
    });
    const detector = new Detector({ formats: ['qr_code'] });
    const codes = await detector.detect(img);
    const first = Array.isArray(codes) ? codes.find((c: any) => c?.rawValue) : null;
    if (first?.rawValue) return String(first.rawValue);
  }

  return null;
}
