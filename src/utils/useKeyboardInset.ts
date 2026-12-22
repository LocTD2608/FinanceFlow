import { useEffect, useState } from 'react';
import * as RN from 'react-native';

interface KeyboardCoordinates {
  height?: number;
  screenY?: number;
}

interface KeyboardEventPayload {
  endCoordinates?: KeyboardCoordinates;
}

export function computeKeyboardHeight(event?: KeyboardEventPayload): number {
  const rawHeight = Number(event?.endCoordinates?.height ?? 0);
  const screenY = Number(event?.endCoordinates?.screenY ?? 0);
  const winHeight = Number(RN.Dimensions?.get?.('window')?.height ?? 0);
  const fromScreenY =
    winHeight > 0 && screenY > 0 && screenY < winHeight ? winHeight - screenY : 0;
  return Math.max(Math.round(Math.max(rawHeight, fromScreenY)), 0);
}

/**
 * Theo dõi chiều cao bàn phím thiết bị theo thời gian thực (hỗ trợ Android Edge-to-Edge & Modal).
 */
export function useKeyboardInset(enabled = true): {
  keyboardVisible: boolean;
  keyboardHeight: number;
} {
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setKeyboardVisible(false);
      setKeyboardHeight(0);
      return;
    }

    const KeyboardApi = RN.Keyboard;
    if (!KeyboardApi || typeof KeyboardApi.addListener !== 'function') {
      return;
    }

    const isIos = RN.Platform?.OS === 'ios';
    const showEvent = isIos ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = isIos ? 'keyboardWillHide' : 'keyboardDidHide';

    const subShow = KeyboardApi.addListener(showEvent, (e: KeyboardEventPayload) => {
      const h = computeKeyboardHeight(e);
      setKeyboardVisible(true);
      setKeyboardHeight(h > 0 ? h : 280);
    });

    const subHide = KeyboardApi.addListener(hideEvent, () => {
      setKeyboardVisible(false);
      setKeyboardHeight(0);
    });

    return () => {
      subShow?.remove?.();
      subHide?.remove?.();
    };
  }, [enabled]);

  return { keyboardVisible, keyboardHeight };
}
