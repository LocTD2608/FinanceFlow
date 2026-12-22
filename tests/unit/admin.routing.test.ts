import { shouldRenderAdminPortal, canReturnToAdminPortal } from '../../src/utils/adminRouting';
import { useAuthStore } from '../../src/store/useAuthStore';

describe('Admin RBAC Routing helpers', () => {
  it('returns true for shouldRenderAdminPortal when user is admin and activeMode is admin', () => {
    expect(shouldRenderAdminPortal({ role: 'admin' }, 'admin')).toBe(true);
  });

  it('returns false for shouldRenderAdminPortal when user is admin in user preview mode', () => {
    expect(shouldRenderAdminPortal({ role: 'admin' }, 'user')).toBe(false);
  });

  it('returns false for shouldRenderAdminPortal for non-admin or unauthenticated user regardless of mode', () => {
    expect(shouldRenderAdminPortal({ role: 'user' }, 'admin')).toBe(false);
    expect(shouldRenderAdminPortal({ role: 'user' }, 'user')).toBe(false);
    expect(shouldRenderAdminPortal(null, 'admin')).toBe(false);
    expect(shouldRenderAdminPortal(undefined, 'admin')).toBe(false);
    expect(shouldRenderAdminPortal({}, 'admin')).toBe(false);
  });

  it('allows returning to Admin Portal only when admin is in user mode', () => {
    expect(canReturnToAdminPortal({ role: 'admin' }, 'user')).toBe(true);
    expect(canReturnToAdminPortal({ role: 'admin' }, 'admin')).toBe(false);
    expect(canReturnToAdminPortal({ role: 'user' }, 'user')).toBe(false);
    expect(canReturnToAdminPortal({ role: 'user' }, 'admin')).toBe(false);
    expect(canReturnToAdminPortal(null, 'user')).toBe(false);
    expect(canReturnToAdminPortal(undefined, 'user')).toBe(false);
  });
});

describe('useAuthStore Admin RBAC lifecycle', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, token: null, activeMode: 'user' });
  });

  it('handles admin login -> preview user mode -> logout -> regular user login -> admin login cleanly', async () => {
    const adminUser = {
      id: 'a1',
      username: 'Admin FF',
      email: 'admin@ff.vn',
      role: 'admin' as const,
      status: 'active' as const,
    };
    const regularUser = {
      id: 'u1',
      username: 'Normal User',
      email: 'user@ff.vn',
      role: 'user' as const,
      status: 'active' as const,
    };

    // 1. Login as admin sets activeMode to 'admin'
    await useAuthStore.getState().setUser(adminUser, 'real_jwt');
    let state = useAuthStore.getState();
    expect(state.activeMode).toBe('admin');
    expect(shouldRenderAdminPortal(state.user, state.activeMode)).toBe(true);
    expect(canReturnToAdminPortal(state.user, state.activeMode)).toBe(false);

    // 2. Switching to user preview mode disables AdminPortal and enables return pill
    useAuthStore.getState().setActiveMode('user');
    state = useAuthStore.getState();
    expect(state.activeMode).toBe('user');
    expect(shouldRenderAdminPortal(state.user, state.activeMode)).toBe(false);
    expect(canReturnToAdminPortal(state.user, state.activeMode)).toBe(true);

    // 3. Logout resets user, token, and activeMode
    await useAuthStore.getState().logout();
    state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.activeMode).toBe('user');
    expect(shouldRenderAdminPortal(state.user, state.activeMode)).toBe(false);
    expect(canReturnToAdminPortal(state.user, state.activeMode)).toBe(false);

    // 4. Subsequent login as regular user keeps activeMode: 'user'
    await useAuthStore.getState().setUser(regularUser, 'user_jwt');
    state = useAuthStore.getState();
    expect(state.activeMode).toBe('user');
    expect(shouldRenderAdminPortal(state.user, state.activeMode)).toBe(false);
    expect(canReturnToAdminPortal(state.user, state.activeMode)).toBe(false);

    // 5. Subsequent login as admin sets activeMode: 'admin'
    await useAuthStore.getState().setUser(adminUser, 'real_jwt_2');
    state = useAuthStore.getState();
    expect(state.activeMode).toBe('admin');
    expect(shouldRenderAdminPortal(state.user, state.activeMode)).toBe(true);
    expect(canReturnToAdminPortal(state.user, state.activeMode)).toBe(false);
  });
});
