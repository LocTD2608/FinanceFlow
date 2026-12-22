import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

interface NativeClipboardModule {
  setString?: (content: string) => void;
  getString?: () => Promise<string>;
}

function getNativeClipboard(): NativeClipboardModule | null {
  try {
    if (TurboModuleRegistry && typeof TurboModuleRegistry.get === 'function') {
      const turbo = TurboModuleRegistry.get('Clipboard') as NativeClipboardModule | null;
      if (turbo && typeof turbo.setString === 'function') {
        return turbo;
      }
    }
  } catch {
    // Fallback to legacy NativeModules lookup
  }

  try {
    const legacy = (NativeModules as Record<string, unknown> | undefined)?.Clipboard as
      | NativeClipboardModule
      | undefined;
    if (legacy && typeof legacy.setString === 'function') {
      return legacy;
    }
  } catch {
    // Ignore when running in non-native test environments
  }

  return null;
}

/**
 * Sao chép văn bản vào Clipboard trên cả Web và Native (Android / iOS APK runtime 1.0.0).
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  const value = String(text ?? '');
  if (!value) return false;

  if (Platform.OS === 'web') {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch {
      // Fallback to hidden textarea copy
    }

    try {
      if (typeof document !== 'undefined' && document.body) {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', 'true');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
        document.body.removeChild(textarea);
        return Boolean(ok);
      }
    } catch {
      return false;
    }
    return false;
  }

  const nativeClipboard = getNativeClipboard();
  if (nativeClipboard?.setString) {
    nativeClipboard.setString(value);
    return true;
  }

  return false;
}
