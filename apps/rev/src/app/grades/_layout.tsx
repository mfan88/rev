import { Stack } from 'expo-router'
import { useTheme } from '@/hooks/use-theme'

export default function GradesLayout() {
  const { colors } = useTheme()
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgCanvas } }}
    />
  )
}
