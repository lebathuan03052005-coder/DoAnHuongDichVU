import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from '../context/AppContext';
import { ToastProvider } from '../context/ToastContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AppProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ headerShown: false }} />
            <Stack.Screen
              name="add-staff"
              options={{ headerShown: false, presentation: 'modal' }}
            />
            <Stack.Screen
              name="create-transfer"
              options={{ headerShown: false, presentation: 'modal' }}
            />
            <Stack.Screen
              name="price-adjust"
              options={{ headerShown: false, presentation: 'modal' }}
            />
            <Stack.Screen
              name="purchase"
              options={{ headerShown: false, presentation: 'modal' }}
            />
            <Stack.Screen name="purchase-receipt" options={{ headerShown: false }} />
            <Stack.Screen name="staff-detail" options={{ headerShown: false }} />
            <Stack.Screen name="notifications" options={{ headerShown: false }} />
            <Stack.Screen
              name="staff-permissions"
              options={{ headerShown: false, presentation: 'modal' }}
            />
          </Stack>
        </AppProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
