import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
} from '@expo-google-fonts/geist'
import { GeistMono_400Regular, GeistMono_500Medium } from '@expo-google-fonts/geist-mono'
import { Sora_700Bold } from '@expo-google-fonts/sora'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { AppShell } from '@/components/desktop'
import { useTheme } from '@/hooks/use-theme'
import { BackgroundSync } from '@/lib/background-sync'
import { SessionProvider, useSession } from '@/lib/session-context'
import { GradesProvider } from '@/screens/grades/store'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    GeistMono_400Regular,
    GeistMono_500Medium,
    Sora_700Bold,
  })
  if (!fontsLoaded && !fontError) return null
  return (
    <SessionProvider>
      <Routes />
    </SessionProvider>
  )
}

/** Every route but /pair needs a paired device; the router redirects between the two groups. */
function Routes() {
  const session = useSession()
  const { colors, dark } = useTheme()
  useEffect(() => {
    if (session.status !== 'loading') SplashScreen.hideAsync()
  }, [session.status])
  if (session.status === 'loading') return null
  const paired = session.status === 'paired'
  const stack = (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgCanvas } }}
    >
      <Stack.Protected guard={paired}>
        <Stack.Screen name="index" />
        <Stack.Screen name="course/[code]" />
        <Stack.Screen
          name="tutor"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.7, 1],
            sheetGrabberVisible: true,
            sheetCornerRadius: 16,
            contentStyle: { backgroundColor: colors.bgSurface },
          }}
        />
        <Stack.Screen name="grades" />
        <Stack.Screen name="search" />
        <Stack.Screen name="jobs" />
        <Stack.Screen name="settings" />
        <Stack.Screen
          name="add-material"
          options={{ presentation: 'transparentModal', animation: 'fade' }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!paired}>
        <Stack.Screen name="pair" />
      </Stack.Protected>
      {/* Must come after the guarded groups: a blocked guard falls back to the first screen. */}
      <Stack.Screen name="welcome" />
    </Stack>
  )
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {session.status === 'paired' && <BackgroundSync client={session.client} />}
      <AppShell enabled={paired}>
        {paired ? <GradesProvider>{stack}</GradesProvider> : stack}
      </AppShell>
    </>
  )
}
