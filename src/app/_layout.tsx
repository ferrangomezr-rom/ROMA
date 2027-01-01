import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useReduceMotion } from '@/lib/motion';
import { colors } from '@/lib/theme';

export default function RootLayout() {
  const reduceMotion = useReduceMotion();
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
          animation: reduceMotion ? 'none' : 'fade',
          animationDuration: 260,
        }}>
        <Stack.Screen
          name="cuentame"
          options={{
            presentation: 'fullScreenModal',
            animation: reduceMotion ? 'none' : 'slide_from_bottom',
            animationDuration: 280,
          }}
        />
      </Stack>
    </>
  );
}
