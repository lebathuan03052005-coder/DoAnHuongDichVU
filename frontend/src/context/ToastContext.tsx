import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';

export type ToastType = 'success' | 'error' | 'warning';

interface ToastState {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
  showSuccess: (message: string) => void;
  showError: (error: unknown, fallbackMessage?: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const TOAST_CONFIG: Record<
  ToastType,
  { bg: string; border: string; text: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  success: {
    bg: '#ECFDF5',
    border: '#A7F3D0',
    text: '#166534',
    icon: 'checkmark-circle',
  },
  error: {
    bg: '#FEF2F2',
    border: '#FECACA',
    text: '#991B1B',
    icon: 'alert-circle',
  },
  warning: {
    bg: '#FFFBEB',
    border: '#FDE68A',
    text: '#92400E',
    icon: 'warning',
  },
};

export const extractErrorMessage = (error: unknown, fallback = 'Đã xảy ra lỗi, vui lòng thử lại.'): string => {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  return fallback;
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));

  const hideToast = useCallback(() => {
    Animated.timing(opacity, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start(() => setToast(null));
  }, [opacity]);

  const showToast = useCallback(
    (message: string, type: ToastType = 'success') => {
      if (timerRef.current) clearTimeout(timerRef.current);

      setToast({ id: Date.now(), type, message });
      opacity.setValue(0);
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();

      timerRef.current = setTimeout(hideToast, 3200);
    },
    [hideToast, opacity]
  );

  const showSuccess = useCallback((message: string) => showToast(message, 'success'), [showToast]);

  const showError = useCallback(
    (error: unknown, fallbackMessage?: string) =>
      showToast(extractErrorMessage(error, fallbackMessage), 'error'),
    [showToast]
  );

  const cfg = toast ? TOAST_CONFIG[toast.type] : null;

  return (
    <ToastContext.Provider value={{ showToast, showSuccess, showError }}>
      {children}
      {toast && cfg && (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.wrapper,
            { top: Math.max(insets.top, 12) + 8, opacity },
          ]}
        >
          <View style={[styles.banner, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
            <Ionicons name={cfg.icon} size={20} color={cfg.text} />
            <Text style={[styles.message, { color: cfg.text }]} numberOfLines={3}>
              {toast.message}
            </Text>
            <TouchableOpacity hitSlop={8} onPress={hideToast}>
              <Ionicons name="close" size={18} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
  },
  message: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
});
