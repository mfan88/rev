import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { assistantWidth as widths } from '@/hooks/layout'
import { readJson, writeJson } from '@/lib/storage'

const ASSISTANT_KEY = 'desktop.assistantOpen'
const SIDEBAR_KEY = 'desktop.sidebarOpen'
const WIDTH_KEY = 'desktop.assistantWidth'

type Shell = {
  assistantOpen: boolean
  toggleAssistant: () => void
  setAssistantOpen: (v: boolean) => void
  sidebarOpen: boolean
  toggleSidebar: () => void
  /** The assistant panel's chosen width (before clamping to the window). */
  assistantWidth: number
  /** Sets and remembers the panel width; call it when a drag ends. */
  setAssistantWidth: (w: number) => void
}

const Ctx = createContext<Shell>({
  assistantOpen: true,
  toggleAssistant: () => {},
  setAssistantOpen: () => {},
  sidebarOpen: true,
  toggleSidebar: () => {},
  assistantWidth: widths.initial,
  setAssistantWidth: () => {},
})

/** One open/closed flag, default open, remembered across launches under `key`. */
function useRemembered(key: string) {
  const [open, setOpenState] = useState(true)

  useEffect(() => {
    readJson<boolean>(key, true).then(setOpenState)
  }, [key])

  const setOpen = useCallback(
    (v: boolean) => {
      setOpenState(v)
      writeJson(key, v)
    },
    [key],
  )
  const toggle = useCallback(() => {
    setOpenState((o) => {
      writeJson(key, !o)
      return !o
    })
  }, [key])

  return [open, setOpen, toggle] as const
}

/**
 * Desktop chrome state: whether the navigation sidebar (left) and the assistant panel (right) are
 * open, and how wide the panel is. All three are remembered between launches.
 */
export function ShellProvider({ children }: { children: ReactNode }) {
  const [assistantOpen, setAssistantOpen, toggleAssistant] = useRemembered(ASSISTANT_KEY)
  const [sidebarOpen, , toggleSidebar] = useRemembered(SIDEBAR_KEY)
  const [assistantWidth, setWidth] = useState<number>(widths.initial)

  useEffect(() => {
    readJson<number>(WIDTH_KEY, widths.initial).then((w) => {
      if (typeof w === 'number' && Number.isFinite(w)) setWidth(w)
    })
  }, [])
  const setAssistantWidth = useCallback((w: number) => {
    setWidth(w)
    writeJson(WIDTH_KEY, w)
  }, [])

  const value = useMemo(
    () => ({
      assistantOpen,
      toggleAssistant,
      setAssistantOpen,
      sidebarOpen,
      toggleSidebar,
      assistantWidth,
      setAssistantWidth,
    }),
    [
      assistantOpen,
      toggleAssistant,
      setAssistantOpen,
      sidebarOpen,
      toggleSidebar,
      assistantWidth,
      setAssistantWidth,
    ],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useShell = () => useContext(Ctx)
