import { Stack } from 'expo-router'
import { useTheme } from '@/hooks/use-theme'

/** One course: Learn (index), Practice and Long answers share this stack. */
export default function CourseLayout() {
  const { colors } = useTheme()
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bgCanvas },
        animation: 'fade',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="practice" />
      <Stack.Screen name="long-answers" options={{ animation: 'default' }} />
    </Stack>
  )
}
