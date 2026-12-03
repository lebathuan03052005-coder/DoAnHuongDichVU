import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, StyleSheet, Platform } from 'react-native';
import { Colors } from '../../constants/Colors';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';

interface TabIconProps {
  name: keyof typeof Ionicons.glyphMap;
  focused: boolean;
}

/** Mọi tab dùng chung 1 khung icon để không bị lệch kích thước / căn giữa */
const TabIcon: React.FC<TabIconProps> = ({ name, focused }) => (
  <View style={[styles.iconPill, focused && styles.iconPillActive]}>
    <Ionicons name={name} size={20} color={focused ? Colors.primary : Colors.textMuted} />
  </View>
);

export default function TabLayout() {
  const { isAuthenticated, can, canViewStaff } = useApp();
  const { showError } = useToast();
  const showOrders = can('orders');
  const showInventory = can('inventory');
  const showStaff = canViewStaff;

  // Chưa đăng nhập thì không cho vào khu vực quản lý.
  if (!isAuthenticated) {
    return <Redirect href="/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#F3F4F6',
          height: Platform.OS === 'ios' ? 88 : 68,
          paddingBottom: Platform.OS === 'ios' ? 30 : 10,
          paddingTop: 8,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      {/* 1. Tổng quan */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tổng quan',
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'grid' : 'grid-outline'} focused={focused} />
          ),
        }}
      />

      {/* 2. Đơn hàng — thiếu quyền thì vẫn thấy tab nhưng bấm không mở được */}
      <Tabs.Screen
        name="orders/index"
        options={{
          title: 'Đơn hàng',
          tabBarItemStyle: showOrders ? undefined : styles.tabItemLocked,
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'receipt' : 'receipt-outline'} focused={focused} />
          ),
        }}
        listeners={{
          tabPress: (event) => {
            if (showOrders) return;
            event.preventDefault();
            showError(undefined, 'Tài khoản của bạn không có quyền xem Đơn hàng.');
          },
        }}
      />

      {/* 3. Sản phẩm / Kho */}
      <Tabs.Screen
        name="inventory/index"
        options={{
          title: 'Sản phẩm',
          tabBarItemStyle: showInventory ? undefined : styles.tabItemLocked,
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'cube' : 'cube-outline'} focused={focused} />
          ),
        }}
        listeners={{
          tabPress: (event) => {
            if (showInventory) return;
            event.preventDefault();
            showError(undefined, 'Tài khoản của bạn không có quyền xem Sản phẩm.');
          },
        }}
      />

      {/* 4. Nhân viên — chỉ Admin và Quản lý được xem danh sách */}
      <Tabs.Screen
        name="staff/index"
        options={{
          title: 'Nhân viên',
          href: showStaff ? undefined : null,
          tabBarItemStyle: showStaff ? undefined : styles.tabItemLocked,
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'people' : 'people-outline'} focused={focused} />
          ),
        }}
        listeners={{
          tabPress: (event) => {
            if (showStaff) return;
            event.preventDefault();
            showError(undefined, 'Không thể xem danh sách nhân viên.');
          },
        }}
      />

      {/* 5. Cá nhân */}
      <Tabs.Screen
        name="profile/index"
        options={{
          title: 'Cá nhân',
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'person' : 'person-outline'} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 46,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: '#E8F3ED',
  },
  /** Tab hiển thị nhưng bị làm mờ vì tài khoản không có quyền */
  tabItemLocked: {
    opacity: 0.4,
  },
});
