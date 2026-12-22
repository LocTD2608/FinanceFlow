export type ActiveMode = 'admin' | 'user';

export function shouldRenderAdminPortal(
  user: { role?: string } | null | undefined,
  activeMode: ActiveMode
): boolean {
  return user?.role === 'admin' && activeMode === 'admin';
}

export function canReturnToAdminPortal(
  user: { role?: string } | null | undefined,
  activeMode: ActiveMode
): boolean {
  return user?.role === 'admin' && activeMode === 'user';
}
