import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChevronLeft, CircleAlert, ShieldCheck, X } from 'lucide-react-native';
import { securityApi } from '../api/security';
import { COLORS } from '../constants/theme';
import { NumericKeypad, PinDots } from './PinInputModal';

export interface ChangePinModalProps {
  visible: boolean;
  token?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

type ChangeStep = 'old_pin' | 'new_pin' | 'confirm_pin';

export default function ChangePinModal({
  visible,
  token,
  onSuccess,
  onCancel,
}: ChangePinModalProps) {
  const [step, setStep] = useState<ChangeStep>('old_pin');
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setStep('old_pin');
      setOldPin('');
      setNewPin('');
      setConfirmPin('');
      setErrorMessage('');
      setLoading(false);
    }
  }, [visible]);

  const currentPin = step === 'old_pin' ? oldPin : step === 'new_pin' ? newPin : confirmPin;

  const handleKeyPress = (digit: string) => {
    if (loading || currentPin.length >= 6) return;
    setErrorMessage('');
    const next = currentPin + digit;

    if (step === 'old_pin') {
      setOldPin(next);
      if (next.length === 6) {
        setTimeout(() => setStep('new_pin'), 150);
      }
      return;
    }

    if (step === 'new_pin') {
      setNewPin(next);
      if (next.length === 6) {
        if (next === oldPin) {
          setErrorMessage('Mã PIN mới không được trùng với mã PIN hiện tại.');
          setTimeout(() => setNewPin(''), 350);
          return;
        }
        setTimeout(() => setStep('confirm_pin'), 150);
      }
      return;
    }

    setConfirmPin(next);
    if (next.length === 6) {
      if (next !== newPin) {
        setErrorMessage('Mã PIN xác nhận không khớp. Vui lòng nhập lại.');
        setTimeout(() => setConfirmPin(''), 350);
        return;
      }
      void submitChange(oldPin, newPin, next);
    }
  };

  const handleBackspace = () => {
    if (loading) return;
    setErrorMessage('');
    if (step === 'old_pin') setOldPin((p) => p.slice(0, -1));
    else if (step === 'new_pin') setNewPin((p) => p.slice(0, -1));
    else setConfirmPin((p) => p.slice(0, -1));
  };

  const handleBackStep = () => {
    if (loading) return;
    setErrorMessage('');
    if (step === 'confirm_pin') {
      setConfirmPin('');
      setStep('new_pin');
    } else if (step === 'new_pin') {
      setNewPin('');
      setStep('old_pin');
    } else {
      onCancel();
    }
  };

  const submitChange = async (curOld: string, curNew: string, curConfirm: string) => {
    setLoading(true);
    try {
      const res = await securityApi.changePin(token, curOld, curNew, curConfirm);
      if (res.success) {
        const existingBio = await AsyncStorage.getItem('@financeflow_biometric_pin');
        if (existingBio) {
          await AsyncStorage.setItem('@financeflow_biometric_pin', curNew);
        }
        onSuccess();
      } else {
        setErrorMessage(res.message || 'Không thể đổi mã PIN.');
        if (res.message?.toLowerCase().includes('cũ')) {
          setOldPin('');
          setNewPin('');
          setConfirmPin('');
          setStep('old_pin');
        } else {
          setConfirmPin('');
        }
      }
    } catch {
      setErrorMessage('Không thể kết nối máy chủ để đổi mã PIN.');
      setConfirmPin('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <TouchableOpacity style={styles.iconBtn} onPress={handleBackStep}>
              {step === 'old_pin' ? (
                <X size={20} color="#64748b" />
              ) : (
                <ChevronLeft size={20} color="#0f172a" />
              )}
            </TouchableOpacity>
            <View style={styles.badge}>
              <ShieldCheck size={14} color={COLORS.plumAccent} />
              <Text style={styles.badgeText}>Đổi mã PIN giao dịch</Text>
            </View>
            <View style={{ width: 34 }} />
          </View>

          <Text style={styles.title}>
            {step === 'old_pin'
              ? 'Nhập mã PIN hiện tại'
              : step === 'new_pin'
              ? 'Nhập mã PIN mới (6 số)'
              : 'Xác nhận mã PIN mới'}
          </Text>
          <Text style={styles.subtitle}>
            {step === 'old_pin'
              ? 'Xác minh mã PIN đang dùng trước khi đặt mã mới'
              : step === 'new_pin'
              ? 'Chọn 6 chữ số khác với mã PIN hiện tại'
              : 'Nhập lại 6 chữ số vừa chọn để hoàn tất'}
          </Text>

          <View style={styles.dotsWrap}>
            <PinDots value={currentPin} hasError={!!errorMessage} />
          </View>

          {errorMessage ? (
            <View style={styles.errorRow}>
              <CircleAlert size={14} color="#ef4444" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : (
            <View style={{ height: 22 }} />
          )}

          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={COLORS.plumAccent} />
              <Text style={styles.loadingText}>Đang cập nhật mã PIN...</Text>
            </View>
          ) : (
            <NumericKeypad onPressDigit={handleKeyPress} onPressDelete={handleBackspace} />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    alignItems: 'center',
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.bgChip,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.plumAccent,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 18,
  },
  dotsWrap: {
    marginBottom: 10,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 22,
    marginBottom: 6,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingWrap: {
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
  },
});
