import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Colors } from '../../constants/Colors';
import { InlineBranchPicker } from '../common/InlineBranchPicker';
import { notificationService } from '../../services/api/notificationService';

interface HeaderProps {
  branchId: string;
  showBranchPicker: boolean;
  isAdmin: boolean;
  onBranchSelect: (branchId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  branchId,
  showBranchPicker,
  isAdmin,
  onBranchSelect,
}) => {
  const [unreadCount, setUnreadCount] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    const refreshUnreadCount = async () => {
      try {
        const result = await notificationService.list();
        if (active) setUnreadCount(result.unreadCount);
      } catch {
        // Giữ số đang hiển thị nếu backend tạm thời không truy cập được.
      }
    };
    void refreshUnreadCount();
    const interval = setInterval(() => void refreshUnreadCount(), 60_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []));

  return (
    <View style={styles.container}>
      <View style={styles.leftCol}>
        <Text style={styles.subTitle}>STORE MANAGER</Text>
        <Text style={styles.title}>Tổng quan</Text>
        {showBranchPicker && (
          <InlineBranchPicker
            value={branchId}
            onSelect={onBranchSelect}
            includeAll={isAdmin}
            allLabel="Tất cả chi nhánh"
          />
        )}
      </View>

      <TouchableOpacity
        style={styles.notificationBtn}
        activeOpacity={0.8}
        onPress={() => router.push('/notifications')}
        accessibilityRole="button"
        accessibilityLabel="Mở thông báo"
      >
        <Ionicons name="notifications-outline" size={22} color={Colors.textPrimary} />
        {unreadCount > 0 && (
          <View style={styles.notificationBadge}>
            <Text style={styles.notificationBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  leftCol: {
    flex: 1,
  },
  subTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    letterSpacing: 1,
    marginBottom: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  notificationBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  notificationBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC2626',
    borderWidth: 1.5,
    borderColor: Colors.surface,
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 12,
  },
});
