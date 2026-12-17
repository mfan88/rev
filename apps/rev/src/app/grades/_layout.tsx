import { Stack } from 'expo-router'
import { useTheme } from '@/hooks/use-theme'
import { GradesProvider } from '@/screens/grades/store'

export default function GradesLayout() {
  const { colors } = useTheme()
  return (
    <GradesProvider>
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgCanvas } }}
      />
    </GradesProvider>
  )
}
