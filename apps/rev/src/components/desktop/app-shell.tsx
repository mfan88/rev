import { usePathname } from 'expo-router'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useLayout } from '@/hooks/use-layout'
import { useTheme } from '@/hooks/use-theme'
import { AssistantPanel } from './assistant-panel'
import { ShellProvider, useShell } from './shell-state'
import { Sidebar } from './sidebar'
import { TopBar } from './top-bar'
import { useSearchShortcut } from './use-search-shortcut'

function Frame({ children, shown, full }: { children: ReactNode; shown: boolean; full: boolean }) {
  const { colors } = useTheme()
  const { assistantOpen, sidebarOpen } = useShell()
  return (
    <View style={[styles.fill, shown && { backgroundColor: colors.bgCanvas }]}>
      {shown && <TopBar />}
      <View style={[styles.fill, shown && styles.row]}>
        {shown && <Sidebar rail={!sidebarOpen} />}
        <View
          style={[
            styles.fill,
            shown && styles.main,
            shown && { backgroundColor: colors.bgSurface },
          ]}
        >
          {children}
        </View>
        {shown && full && assistantOpen && <AssistantPanel />}
      </View>
    </View>
  )
}

/**
 * Wraps every route. On a wide window (paired, not on /welcome) it adds the top bar, the sidebar
 * (left) and the assistant panel (right); the top bar's buttons fold the sidebar to an icon rail
 * and hide the panel. ⌘K opens search from anywhere; Esc closes it. The wrapper structure is identical otherwise, so the Stack never remounts.
 */
export function AppShell({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const { wide, full } = useLayout()
  const pathname = usePathname()
  const shown = wide && enabled && pathname !== '/welcome'
  useSearchShortcut(shown)
  return (
    <ShellProvider>
      <Frame shown={shown} full={full}>
        {children}
      </Frame>
    </ShellProvider>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row' },
  main: { overflow: 'hidden' },
})
