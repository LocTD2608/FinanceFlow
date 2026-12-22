jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('react-native-svg', () => {
  const ReactLocal = require('react');
  const make = (name: string) =>
    ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement(name, props, children);
  return {
    __esModule: true,
    default: make('Svg'),
    Path: make('Path'),
    G: make('G'),
  };
});

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: {} } },
}));

jest.mock('react-native', () => {
  const ReactLocal = require('react');
  return {
    ActivityIndicator: (props: Record<string, unknown>) =>
      ReactLocal.createElement('ActivityIndicator', props),
    Animated: {
      Value: class { setValue() {} interpolate() { return 0; } },
      View: ({ children, ...props }: Record<string, unknown>) =>
        ReactLocal.createElement('AnimatedView', props, children),
      timing: () => ({ start: (cb?: any) => cb?.({ finished: true }), stop: jest.fn() }),
      spring: () => ({ start: (cb?: any) => cb?.({ finished: true }), stop: jest.fn() }),
      parallel: () => ({ start: (cb?: any) => cb?.({ finished: true }), stop: jest.fn() }),
    },
    AppState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
    Easing: { out: (f: unknown) => f, cubic: (x: number) => x },
    Linking: {
      openURL: jest.fn().mockResolvedValue(true),
      canOpenURL: jest.fn().mockResolvedValue(true),
    },
    Modal: ({ visible, children }: Record<string, unknown>) =>
      visible ? ReactLocal.createElement('Modal', null, children) : null,
    PanResponder: { create: () => ({ panHandlers: {} }) },
    Platform: { OS: 'android', select: (obj: Record<string, unknown>) => obj.android ?? obj.default },
    Pressable: ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement('Pressable', props, children),
    ScrollView: ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement('ScrollView', props, children),
    StyleSheet: {
      create: <T extends Record<string, unknown>>(s: T) => s,
      flatten: (s: unknown) => s,
      absoluteFill: {},
    },
    Text: ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement('Text', props, children),
    TextInput: (props: Record<string, unknown>) =>
      ReactLocal.createElement('TextInput', props),
    View: ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement('View', props, children),
  };
});

jest.mock('../../src/components/ui/Primitives', () => {
  const ReactLocal = require('react');
  return {
    ModalSheetFrame: ({ visible, children, footer }: Record<string, unknown>) =>
      visible ? ReactLocal.createElement('View', null, children, footer) : null,
    TactileButton: ({ label, onPress, disabled }: Record<string, unknown>) =>
      ReactLocal.createElement('Pressable', { onPress, disabled, accessibilityLabel: label },
        ReactLocal.createElement('Text', null, label as string)
      ),
  };
});

jest.mock('../../src/components/Motion', () => {
  const ReactLocal = require('react');
  return {
    TactilePressable: ({ children, ...props }: Record<string, unknown>) =>
      ReactLocal.createElement('Pressable', props, children),
  };
});

import React from 'react';
import { Linking } from 'react-native';
import { createRoot, type Root } from 'test-renderer';
import { authApi } from '../../src/api/auth';
import { SocialAuthModal } from '../../src/components/auth/SocialAuthModal';
import { isValidOAuthUrl, startSocialOAuthSession } from '../../src/utils/socialOAuth';

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  if (node && typeof node === 'object') {
    const rec = node as { children?: unknown; props?: { children?: unknown } };
    const kids = rec.children ?? rec.props?.children;
    if (kids !== undefined) return collectText(kids);
  }
  return '';
}

describe('Cross-platform Google & Facebook OAuth on Android APK', () => {
  let root: Root | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
    jest.useRealTimers();
  });

  it('validates allowed OAuth HTTPS hosts strictly', () => {
    expect(isValidOAuthUrl('https://accounts.google.com/o/oauth2/v2/auth?x=1')).toBe(true);
    expect(isValidOAuthUrl('https://www.facebook.com/v20.0/dialog/oauth?x=1')).toBe(true);
    expect(isValidOAuthUrl('http://accounts.google.com/o/oauth2/v2/auth')).toBe(false);
    expect(isValidOAuthUrl('https://evil.example.com/oauth')).toBe(false);
  });

  it('startSocialOAuthSession opens Google auth URL via Linking.openURL on Android even if canOpenURL returns false', async () => {
    (Linking.canOpenURL as jest.Mock).mockResolvedValueOnce(false);
    const fakeState = 'a'.repeat(64);
    const fakeUrl = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=test&state=' + fakeState;
    jest.spyOn(authApi, 'startOAuth').mockResolvedValue({
      success: true,
      data: {
        state: fakeState,
        provider: 'google',
        authUrl: fakeUrl,
        expiresInSeconds: 300,
      },
    });

    const session = await startSocialOAuthSession('google');
    expect(authApi.startOAuth).toHaveBeenCalledWith('google', 'android', undefined);
    expect(Linking.openURL).toHaveBeenCalledWith(fakeUrl);
    expect(session.state).toBe(fakeState);
  });

  it('startSocialOAuthSession reports friendly error if Linking.openURL itself fails', async () => {
    (Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error('No Activity found'));
    const fakeState = 'c'.repeat(64);
    const fakeUrl = 'https://www.facebook.com/v20.0/dialog/oauth?client_id=test&state=' + fakeState;
    jest.spyOn(authApi, 'startOAuth').mockResolvedValue({
      success: true,
      data: {
        state: fakeState,
        provider: 'facebook',
        authUrl: fakeUrl,
        expiresInSeconds: 300,
      },
    });

    await expect(startSocialOAuthSession('facebook')).rejects.toThrow(
      'Không mở được trình duyệt trên thiết bị'
    );
  });

  it('renders real Google button on Android and exchanges completed session into JWT', async () => {
    const fakeState = 'b'.repeat(64);
    const fakeUrl = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=test&state=' + fakeState;
    const onAuthenticated = jest.fn();

    jest.spyOn(authApi, 'getOAuthProviders').mockResolvedValue({
      success: true,
      data: { google: true, facebook: false },
    });
    jest.spyOn(authApi, 'startOAuth').mockResolvedValue({
      success: true,
      data: {
        state: fakeState,
        provider: 'google',
        authUrl: fakeUrl,
        expiresInSeconds: 300,
      },
    });
    jest.spyOn(authApi, 'exchangeOAuthSession').mockResolvedValue({
      success: true,
      status: 'completed',
      message: 'Đăng nhập Google thành công!',
      token: 'real.jwt.from.server',
      user: {
        id: 'u_g_1',
        username: 'Loc Google',
        email: 'loc@gmail.com',
        authProvider: 'google',
      },
    });

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(SocialAuthModal, {
          visible: true,
          provider: 'google',
          loading: false,
          onClose: jest.fn(),
          onSelectAccount: jest.fn(),
          onAuthenticated,
        })
      );
    });
    await React.act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const googleBtn = root!.container
      .queryAll((inst) => inst.type === 'Pressable')
      .find((node) => node.props.accessibilityLabel === 'Tiếp tục với tài khoản Google');
    expect(googleBtn).toBeTruthy();

    await React.act(async () => {
      await (googleBtn!.props.onPress as () => Promise<void>)();
    });
    expect(Linking.openURL).toHaveBeenCalledWith(fakeUrl);

    // Trigger manual check button
    const checkBtn = root!.container
      .queryAll((inst) => inst.type === 'Pressable')
      .find((node) => collectText(node).includes('Tôi đã đăng nhập xong'));
    expect(checkBtn).toBeTruthy();

    await React.act(async () => {
      await (checkBtn!.props.onPress as () => Promise<void>)();
    });

    expect(onAuthenticated).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'u_g_1', email: 'loc@gmail.com' }),
      'real.jwt.from.server'
    );
  });

  it('shows clear configuration warning when Facebook is missing secret on server', async () => {
    jest.spyOn(authApi, 'getOAuthProviders').mockResolvedValue({
      success: true,
      data: { google: true, facebook: false },
    });

    await React.act(async () => {
      root = createRoot();
      root.render(
        React.createElement(SocialAuthModal, {
          visible: true,
          provider: 'facebook',
          loading: false,
          onClose: jest.fn(),
          onSelectAccount: jest.fn(),
        })
      );
    });
    await React.act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const allText = collectText(root!.container);
    expect(allText).toContain('FACEBOOK_APP_ID / FACEBOOK_APP_SECRET');
    const fbBtn = root!.container
      .queryAll((inst) => inst.type === 'Pressable')
      .find((node) => node.props.accessibilityLabel === 'Tiếp tục với tài khoản Facebook');
    expect(fbBtn?.props.disabled).toBe(true);
  });
});
