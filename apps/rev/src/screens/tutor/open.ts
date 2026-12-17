/**
 * `useOpenTutor()`: "Ask the tutor" for any screen. On a desktop window wide enough for the
 * assistant panel it opens the panel focused on the question or section (and asks `q` straight
 * away); otherwise it opens the iPhone tutor sheet with the same params.
 */
import { router } from 'expo-router'
import { useCallback } from 'react'
import { useShell } from '@/components/desktop'
import { useLayout } from '@/hooks/use-layout'
import { panelFocus } from './focus'

export type OpenTutor = {
  course: string
  section?: string
  item?: string
  about?: string
  q?: string
}

export function useOpenTutor(): (p: OpenTutor) => void {
  const { full } = useLayout()
  const { setAssistantOpen } = useShell()
  return useCallback(
    (p: OpenTutor) => {
      if (!full) {
        router.push({ pathname: '/tutor', params: p })
        return
      }
      panelFocus.set(p)
      setAssistantOpen(true)
    },
    [full, setAssistantOpen],
  )
}
