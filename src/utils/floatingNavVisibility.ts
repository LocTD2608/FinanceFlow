type VisibilityListener = (visible: boolean) => void;

let navVisible = true;
const listeners = new Set<VisibilityListener>();

const emit = () => {
  listeners.forEach((listener) => {
    try {
      listener(navVisible);
    } catch {
      // Ignore individual subscriber errors
    }
  });
};

export const getFloatingNavVisibility = (): boolean => navVisible;

export const showFloatingNav = (): void => {
  if (navVisible) return;
  navVisible = true;
  emit();
};

export const hideFloatingNav = (): void => {
  if (!navVisible) return;
  navVisible = false;
  emit();
};

export const subscribeFloatingNavVisibility = (
  listener: VisibilityListener
): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
