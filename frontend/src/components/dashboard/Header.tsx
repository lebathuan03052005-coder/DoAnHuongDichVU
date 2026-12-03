import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors } from '../../constants/Colors';
import { InlineBranchPicker } from '../common/InlineBranchPicker';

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
});
