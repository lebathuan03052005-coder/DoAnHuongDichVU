import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';

interface RolePermissionCardProps {
  roles?: string[];
  onPress?: () => void;
}

export const RolePermissionCard: React.FC<RolePermissionCardProps> = ({
  roles = ['Quản lý', 'Nhân viên'],
  onPress,
}) => {
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.8} onPress={onPress}>
      <View style={styles.iconBox}>
        <Ionicons name="shield-checkmark-outline" size={18} color="#92400E" />
      </View>

      <View style={styles.textCol}>
        <Text style={styles.title}>Vai trò & phân quyền</Text>
        <Text style={styles.subTitle} numberOfLines={1}>
          {roles.join(' · ')}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBF7EC',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginHorizontal: 20,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#F0E6C8',
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F7ECCE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  subTitle: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 3,
  },
});
