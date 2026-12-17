import { Stack } from 'expo-router'
import { useTheme } from '@/hooks/use-theme'

/** The grades store is provided app-wide (root layout), since Home and Learn read exam dates. */
export default function GradesLayout() {
  const { colors } = useTheme()
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgCanvas } }}
    />
  )
}
