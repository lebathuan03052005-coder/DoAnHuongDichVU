import React from 'react';
import { Alert, Linking, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { staffRoleDisplayLabel } from '../../constants/staffPermissions';
import { Staff } from '../../types';

interface StaffCardProps {
  staff: Staff;
  isCurrentUser?: boolean;
  branchNames?: string[];
  onPress?: () => void;
}

export const StaffCard: React.FC<StaffCardProps> = ({
  staff,
  isCurrentUser = false,
  branchNames,
  onPress,
}) => {
  const isActive = staff.status === 'ACTIVE';

  const openContact = async (url: string, errorMessage: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Không thể mở chức năng', errorMessage);
    }
  };

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.75} onPress={onPress}>
      <View style={styles.infoCol}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {staff.name}
          </Text>
          <View style={[styles.badge, isActive ? styles.badgeActive : styles.badgeLocked]}>
            <Text style={[styles.badgeText, isActive ? styles.badgeTextActive : styles.badgeTextLocked]}>
              {isActive ? 'Chưa khoá' : 'Đã khoá'}
            </Text>
          </View>
        </View>

        <Text style={styles.role} numberOfLines={1}>
          {staff.code} · {staffRoleDisplayLabel(staff.role)}
        </Text>
        {!!staff.phone && (
          <TouchableOpacity
            style={styles.contactButton}
            activeOpacity={0.65}
            onPress={(event) => {
              event.stopPropagation();
              void openContact(`tel:${staff.phone.replace(/[^+\d]/g, '')}`, 'Thiết bị chưa hỗ trợ chức năng gọi điện.');
            }}
            accessibilityRole="button"
            accessibilityLabel={`Gọi ${staff.phone}`}
          >
            <Ionicons name="call-outline" size={14} color={Colors.primary} />
            <Text style={styles.contact} numberOfLines={1}>
              {staff.phone}
            </Text>
          </TouchableOpacity>
        )}
        <Text style={[styles.contact, staff.isActive ? styles.shiftOn : styles.shiftOff]}>
          {staff.isActive ? 'Đang hoạt động' : 'Không hoạt động'}
        </Text>
        {!!branchNames?.length && (
          <Text style={styles.branchNames} numberOfLines={2}>
            Chi nhánh được phân công: {branchNames.join(', ')}
          </Text>
        )}
        <TouchableOpacity
          style={styles.contactButton}
          activeOpacity={0.65}
          onPress={(event) => {
            event.stopPropagation();
            void openContact(`mailto:${staff.email.trim()}`, 'Thiết bị chưa có ứng dụng email được thiết lập.');
          }}
          accessibilityRole="button"
          accessibilityLabel={`Gửi email tới ${staff.email}`}
        >
          <Ionicons name="mail-outline" size={14} color={Colors.primary} />
          <Text style={[styles.contact, styles.email]} numberOfLines={1}>
            {staff.email}
          </Text>
        </TouchableOpacity>
        {isCurrentUser && (
          <Text style={styles.currentUserLabel}>Tài khoản đang đăng nhập</Text>
        )}
      </View>

      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} style={styles.chevron} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 12,
    marginHorizontal: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginLeft: 'auto',
  },
  badgeActive: {
    backgroundColor: Colors.primaryLight,
  },
  badgeLocked: {
    backgroundColor: '#FEF3C7',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgeTextActive: {
    color: Colors.primary,
  },
  badgeTextLocked: {
    color: '#92400E',
  },
  role: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 3,
  },
  contact: {
    flexShrink: 1,
    fontSize: 12,
    color: Colors.textPrimary,
    marginTop: 4,
  },
  contactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 6,
    minHeight: 28,
    paddingRight: 8,
  },
  email: {
    color: Colors.textMuted,
  },
  currentUserLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
    marginTop: 4,
  },
  shiftOn: { color: Colors.statusSuccess, fontWeight: '700' },
  shiftOff: { color: Colors.textMuted },
  branchNames: {
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  chevron: {
    marginLeft: 4,
  },
});
