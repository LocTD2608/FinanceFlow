import { Text, TextInput } from 'react-native';

type ComponentWithDefaultProps = {
  defaultProps?: Record<string, unknown>;
};

function setMaxFontSizeMultiplier(
  Component: unknown,
  maxMultiplier: number
): void {
  if (!Component || (typeof Component !== 'object' && typeof Component !== 'function')) {
    return;
  }

  try {
    const target = Component as ComponentWithDefaultProps;
    const existing = target.defaultProps;

    if (existing && typeof existing === 'object') {
      if (Object.isFrozen(existing)) {
        if (!Object.isFrozen(target)) {
          target.defaultProps = {
            ...existing,
            maxFontSizeMultiplier: maxMultiplier,
          };
        }
        return;
      }
      existing.maxFontSizeMultiplier = maxMultiplier;
      return;
    }

    if (!Object.isFrozen(target)) {
      target.defaultProps = { maxFontSizeMultiplier: maxMultiplier };
    }
  } catch {
    // Ignore in frozen or partial mock environments
  }
}

/**
 * Caps system font scaling app-wide on Text and TextInput to prevent
 * layout clipping and horizontal overflow at high accessibility fontScale.
 */
export function applyGlobalTextScaleGuard(maxMultiplier = 1.2): void {
  const safeMultiplier =
    Number.isFinite(maxMultiplier) && maxMultiplier > 0 ? maxMultiplier : 1.2;
  setMaxFontSizeMultiplier(Text, safeMultiplier);
  setMaxFontSizeMultiplier(TextInput, safeMultiplier);
}
