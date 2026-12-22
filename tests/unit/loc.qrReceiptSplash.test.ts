jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 24, left: 0 }),
}));

jest.mock('expo-camera', () => ({
  CameraView: 'CameraView',
  scanFromURLAsync: jest.fn(),
  useCameraPermissions: () => [{ granted: true }, jest.fn()],
}));

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => false),
  isEnrolledAsync: jest.fn(async () => false),
  authenticateAsync: jest.fn(async () => ({ success: false })),
}));

jest.mock('react-native-qrcode-svg', () => 'QRCode');

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { hostUri: 'localhost:8081' }, manifest2: null },
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const makeSvgComp = (name: string) => {
    const Comp = ({ children, ...props }: Record<string, unknown>) =>
      React.createElement(name, props, children);
    return Comp;
  };
  const Svg = makeSvgComp('Svg');
  return new Proxy(
    {
      __esModule: true,
      default: Svg,
      Svg,
    },
    {
      get(target, prop: string) {
        if (prop in target) return (target as Record<string, unknown>)[prop];
        return makeSvgComp(prop);
      },
    }
  );
});

let mockPlatformOS: 'web' | 'ios' | 'android' = 'ios';
let mockReduceMotionEnabled = false;

jest.mock('react-native', () => {
  const React = require('react');

  class MockAnimatedValue {
    _value: number;
    constructor(initial: number) {
      this._value = initial;
    }
    setValue(v: number) {
      this._value = v;
    }
    interpolate(config: { inputRange: number[]; outputRange: Array<number | string> }) {
      const { inputRange, outputRange } = config;
      return {
        _isInterpolation: true,
        inputRange,
        outputRange,
        source: this,
      };
    }
  }

  const makeComposite = (onStart?: () => void) => ({
    start: (cb?: (result: { finished: boolean }) => void) => {
      onStart?.();
      cb?.({ finished: true });
    },
    stop: jest.fn(),
  });

  const makeComp =
    (name: string) =>
    ({ children, ...props }: Record<string, unknown>) =>
      React.createElement(name, props, children);

  return {
    Platform: {
      get OS() {
        return mockPlatformOS;
      },
      select: (obj: Record<string, unknown>) => obj[mockPlatformOS] ?? obj.default,
    },
    AccessibilityInfo: {
      isReduceMotionEnabled: jest.fn(async () => mockReduceMotionEnabled),
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    Share: {
      share: jest.fn(async () => ({ action: 'sharedAction' })),
    },
    StyleSheet: {
      create: <T extends Record<string, unknown>>(s: T) => s,
      flatten: (s: unknown) => s,
      hairlineWidth: 0.75,
      absoluteFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
      absoluteFillObject: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    },
    Animated: {
      Value: MockAnimatedValue,
      View: makeComp('Animated.View'),
      Text: makeComp('Animated.Text'),
      timing: (val: MockAnimatedValue, cfg: { toValue: number }) =>
        makeComposite(() => val.setValue(cfg.toValue)),
      spring: (val: MockAnimatedValue, cfg: { toValue: number }) =>
        makeComposite(() => val.setValue(cfg.toValue)),
      sequence: (anims: Array<{ start: (cb?: (r: { finished: boolean }) => void) => void }>) =>
        makeComposite(() => anims.forEach((a) => a.start())),
      parallel: (anims: Array<{ start: (cb?: (r: { finished: boolean }) => void) => void }>) =>
        makeComposite(() => anims.forEach((a) => a.start())),
      delay: () => makeComposite(),
      loop: (anim: { start: () => void }) => ({ start: () => anim.start(), stop: jest.fn() }),
    },
    Easing: {
      out: (fn: unknown) => fn,
      in: (fn: unknown) => fn,
      inOut: (fn: unknown) => fn,
      cubic: () => 0,
      quad: () => 0,
      linear: () => 0,
    },
    View: makeComp('View'),
    Image: makeComp('Image'),
    Text: makeComp('Text'),
    TextInput: makeComp('TextInput'),
    Pressable: ({ children, style, ...props }: Record<string, unknown>) => {
      const resolvedStyle = typeof style === 'function' ? style({ pressed: false }) : style;
      return React.createElement('Pressable', { ...props, style: resolvedStyle }, children);
    },
    ScrollView: React.forwardRef(({ children, ...props }: Record<string, unknown>, _ref: unknown) =>
      React.createElement('ScrollView', props, children)
    ),
    KeyboardAvoidingView: makeComp('KeyboardAvoidingView'),
    Modal: ({ visible, children, ...props }: Record<string, unknown>) =>
      visible ? React.createElement('Modal', { visible, ...props }, children) : null,
    ActivityIndicator: makeComp('ActivityIndicator'),
    UIManager: {},
    requireNativeComponent: () => () => null,
    processColor: (c: unknown) => c,
    PanResponder: { create: () => ({ panHandlers: {} }) },
    useWindowDimensions: () => ({ width: 390, height: 844 }),
  };
});

import React from 'react';
import { Share } from 'react-native';
import { createRoot, type Root } from 'test-renderer';
import DynamicQRModal from '../../src/screens/payment/DynamicQRModal';
import { QrScanScreen } from '../../src/screens/payments/QrPaymentScreens';
import { TransferSuccessScreen } from '../../src/screens/payments/TransferScreens';
import { exportTransferReceipt } from '../../src/utils/receiptExporter';
import { BrandSplashOverlay } from '../../src/components/ui/BrandSplashOverlay';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useFinanceStore } from '../../src/store/useFinanceStore';

function collectText(node: any): string {
  if (!node) return '';
  const parts: string[] = [];
  const walk = (n: any) => {
    if (typeof n === 'string' || typeof n === 'number') {
      parts.push(String(n));
      return;
    }
    if (n.props && (typeof n.props.children === 'string' || typeof n.props.children === 'number')) {
      parts.push(String(n.props.children));
    }
    if (Array.isArray(n.children)) {
      for (const c of n.children) {
        walk(c);
      }
    }
  };
  walk(node);
  return parts.join(' ');
}

const flushMicrotasks = async () => {
  await React.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('Task 8: Dynamic QR in My QR, Real PNG Receipt Export & Brand Splash', () => {
  let root: Root | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPlatformOS = 'ios';
    mockReduceMotionEnabled = false;
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
      root = null;
    }
  });

  describe('DynamicQRModal 10.000.000 đ max limit', () => {
    it('rejects amount < 1.000 đ and > 10.000.000 đ with inline error, accepts valid amount', async () => {
      const onClose = jest.fn();
      const onSubmit = jest.fn();

      await React.act(async () => {
        root = createRoot();
        root.render(
          React.createElement(DynamicQRModal, {
            visible: true,
            onClose,
            onSubmit,
          })
        );
      });
      await flushMicrotasks();

      const amountInput = root!.container.queryAll((n) => n.type === 'TextInput')[0];
      const submitBtn = root!.container.queryAll(
        (n) => typeof n.props.onPress === 'function' && collectText(n).includes('Tạo mã QR')
      )[0];

      // < 1000
      await React.act(async () => {
        amountInput.props.onChangeText('500');
      });
      await React.act(async () => {
        submitBtn.props.onPress();
      });
      expect(onSubmit).not.toHaveBeenCalled();
      expect(collectText(root!.container)).toContain('1.000 đ');

      // > 10.000.000
      await React.act(async () => {
        amountInput.props.onChangeText('15000000');
      });
      await React.act(async () => {
        submitBtn.props.onPress();
      });
      expect(onSubmit).not.toHaveBeenCalled();
      expect(collectText(root!.container)).toContain('10.000.000 đ');

      // Valid: 10.000.000
      await React.act(async () => {
        amountInput.props.onChangeText('10000000');
      });
      await React.act(async () => {
        submitBtn.props.onPress();
      });
      expect(onSubmit).toHaveBeenCalledWith({ amount: 10000000, note: '' });
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('QrScanScreen My QR dynamic QR integration', () => {
    it('opens DynamicQRModal, embeds amount & note into QRCode payload, and clears back to static QR', async () => {
      useAuthStore.setState({
        user: { id: 'u_qr_1', username: 'minhloc', phone: '0901234567' } as any,
        customStk: '99998888',
      });
      useFinanceStore.setState({
        bankWallets: [{ id: 'bw_1', name: 'Vietcombank', balance: 5000000 }] as any,
        selectedBankWalletId: 'bw_1',
      });

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(QrScanScreen));
      });
      await flushMicrotasks();

      const myQrTab = root!.container.queryAll(
        (n) =>
          typeof n.props.onPress === 'function' &&
          (n.props.accessibilityLabel === 'Mã QR của tôi' || collectText(n).includes('Mã QR của tôi'))
      )[0];
      await React.act(async () => {
        myQrTab.props.onPress();
      });

      const openDynamicBtn = root!.container.queryAll(
        (n) =>
          typeof n.props.onPress === 'function' &&
          collectText(n).includes('Nhập số tiền & lời nhắn')
      )[0];
      expect(openDynamicBtn).toBeDefined();

      await React.act(async () => {
        openDynamicBtn.props.onPress();
      });

      const modal = root!.container.queryAll((n: any) => n.type === 'Modal')[0];
      expect(modal).toBeDefined();
      expect(modal.props.visible).toBe(true);

      // Fill amount and note inside DynamicQRModal and submit
      const modalInputs = modal.queryAll((n: any) => n.type === 'TextInput');
      const modalAmountInput = modalInputs[0];
      const modalNoteInput = modalInputs[1];
      const modalSubmitBtn = modal.queryAll(
        (n: any) => typeof n.props.onPress === 'function' && collectText(n).includes('Tạo mã QR')
      )[0];

      await React.act(async () => {
        modalAmountInput.props.onChangeText('150000');
        modalNoteInput.props.onChangeText('Cafe sáng');
      });
      await React.act(async () => {
        modalSubmitBtn.props.onPress();
      });

      const qrCode = root!.container.queryAll((n: any) => n.type === 'QRCode')[0];
      const payload = JSON.parse(qrCode.props.value);
      expect(payload.amount).toBe(150000);
      expect(payload.note).toBe('Cafe sáng');

      expect(collectText(root!.container)).toContain('Yêu cầu: 150.000 ₫');

      const clearBtn = root!.container.queryAll(
        (n: any) => n.props.accessibilityLabel === 'Xóa số tiền QR động'
      )[0];
      await React.act(async () => {
        clearBtn.props.onPress();
      });

      const resetPayload = JSON.parse(root!.container.queryAll((n: any) => n.type === 'QRCode')[0].props.value);
      expect(resetPayload.amount).toBeUndefined();
      expect(resetPayload.note).toBeUndefined();
    });
  });

  describe('exportTransferReceipt', () => {
    it('exports PNG via canvas + anchor download on Web', async () => {
      mockPlatformOS = 'web';

      const mockCtx = {
        createLinearGradient: jest.fn(() => ({ addColorStop: jest.fn() })),
        fillRect: jest.fn(),
        beginPath: jest.fn(),
        roundRect: jest.fn(),
        rect: jest.fn(),
        fill: jest.fn(),
        stroke: jest.fn(),
        moveTo: jest.fn(),
        lineTo: jest.fn(),
        fillText: jest.fn(),
        arc: jest.fn(),
        set fillStyle(_v: unknown) {},
        set strokeStyle(_v: unknown) {},
        set lineWidth(_v: unknown) {},
        set font(_v: unknown) {},
        set textAlign(_v: unknown) {},
      };
      const mockCanvas = {
        width: 0,
        height: 0,
        getContext: jest.fn(() => mockCtx),
        toDataURL: jest.fn(() => 'data:image/png;base64,FAKE_PNG'),
      };
      const mockAnchor = {
        href: '',
        download: '',
        click: jest.fn(),
        style: {},
      };

      const origDocument = (globalThis as any).document;
      (globalThis as any).document = {
        createElement: jest.fn((tag: string) => {
          if (tag === 'canvas') return mockCanvas;
          if (tag === 'a') return mockAnchor;
          return {};
        }),
        body: {
          appendChild: jest.fn(),
          removeChild: jest.fn(),
        },
      };

      try {
        const res = await exportTransferReceipt({
          amount: 250000,
          recipientName: 'Nguyễn Văn B',
          recipientStk: '123456789',
          recipientBank: 'Techcombank',
          sourceLabel: 'Vietcombank',
          category: 'Chuyển khoản',
          txId: 'TX123456',
          timestamp: '16/12/2026 19:00',
          note: 'Trả tiền cơm',
        });

        expect(res.ok).toBe(true);
        expect(res.mode).toBe('web-download');
        expect(res.filename).toBe('FinanceFlow-Receipt-TX123456.png');
        expect(mockCanvas.width).toBe(780);
        expect(mockCanvas.height).toBe(1040);
        expect(mockCanvas.toDataURL).toHaveBeenCalledWith('image/png');
        expect(mockAnchor.download).toBe('FinanceFlow-Receipt-TX123456.png');
        expect(mockAnchor.click).toHaveBeenCalled();
      } finally {
        (globalThis as any).document = origDocument;
      }
    });

    it('invokes Share.share on Native Expo Go', async () => {
      mockPlatformOS = 'ios';

      const res = await exportTransferReceipt({
        amount: 500000,
        recipientName: 'Trần Thị C',
        recipientStk: '987654321',
        recipientBank: 'MB Bank',
        txId: 'TX999888',
        note: 'Gửi tiền',
      });

      expect(res.ok).toBe(true);
      expect(res.mode).toBe('native-share');
      expect(Share.share).toHaveBeenCalledTimes(1);
      const shareArg = ((Share.share as jest.Mock).mock.calls[0] as unknown as Array<{ title: string; message: string }>)[0];
      expect(shareArg.title).toContain('FinanceFlow');
      expect(shareArg.message).toContain('500.000');
      expect(shareArg.message).toContain('Trần Thị C');
      expect(shareArg.message).toContain('TX999888');
    });
  });

  describe('TransferSuccessScreen Lưu biên lai', () => {
    it('calls exportTransferReceipt and shows inline confirmation without navigating to 05_home', async () => {
      const setActiveScreenSpy = jest.fn();
      useFinanceStore.setState({
        transferAmount: '300000',
        recipientStkInput: '11223344',
        verifiedRecipient: {
          id: 'r1',
          name: 'Lê Văn D',
          stk: '11223344',
          bankWallets: [{ id: 'b1', name: 'ACB' }],
        } as any,
        selectedRecipientBankId: 'b1',
        bankWallets: [{ id: 'w1', name: 'VPBank', balance: 1000000 }] as any,
        selectedBankWalletId: 'w1',
        lastTransferTxId: 'tx_abc12345',
        transferNote: 'Tiền nhà',
        setActiveScreen: setActiveScreenSpy,
      });

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(TransferSuccessScreen));
      });
      await flushMicrotasks();

      const saveBtn = root!.container.queryAll(
        (n) => typeof n.props.onPress === 'function' && collectText(n).includes('Lưu biên lai')
      )[0];

      await React.act(async () => {
        await saveBtn.props.onPress();
      });

      expect(Share.share).toHaveBeenCalledTimes(1);
      expect(setActiveScreenSpy).not.toHaveBeenCalledWith('05_home');
      expect(collectText(root!.container)).toContain('Đã mở chia sẻ / lưu biên lai giao dịch!');
    });
  });

  describe('BrandSplashOverlay', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('renders FinanceFlow wordmark, subtitle, SVG emblem and calls onFinish after fade-out', async () => {
      const onFinish = jest.fn();
      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(BrandSplashOverlay, { onFinish }));
      });
      await flushMicrotasks();

      const text = collectText(root!.container);
      expect(text).toContain('FinanceFlow');
      expect(text).toContain('Quản lý tài chính thông minh');
      expect(root!.container.queryAll((n) => n.type === 'Svg').length).toBeGreaterThan(0);

      await React.act(async () => {
        jest.advanceTimersByTime(1500);
      });

      expect(onFinish).toHaveBeenCalled();
    });

    it('finishes cleanly without blocking interaction when useReducedMotion is true', async () => {
      mockReduceMotionEnabled = true;
      const onFinish = jest.fn();

      await React.act(async () => {
        root = createRoot();
        root.render(React.createElement(BrandSplashOverlay, { onFinish }));
      });
      await flushMicrotasks();

      await React.act(async () => {
        jest.advanceTimersByTime(500);
      });

      expect(onFinish).toHaveBeenCalled();
      const nonBlockingViews = root!.container.queryAll((n) => n.props.pointerEvents === 'none');
      expect(nonBlockingViews.length).toBeGreaterThan(0);
    });
  });
});
