import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { readJson, writeJson } from '@/lib/storage'

const ASSISTANT_KEY = 'desktop.assistantOpen'
const SIDEBAR_KEY = 'desktop.sidebarOpen'

type Shell = {
  assistantOpen: boolean
  toggleAssistant: () => void
  setAssistantOpen: (v: boolean) => void
  sidebarOpen: boolean
  toggleSidebar: () => void
}

const Ctx = createContext<Shell>({
  assistantOpen: true,
  toggleAssistant: () => {},
  setAssistantOpen: () => {},
  sidebarOpen: true,
  toggleSidebar: () => {},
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
 * open. Both default to open and are remembered between launches.
 */
export function ShellProvider({ children }: { children: ReactNode }) {
  const [assistantOpen, setAssistantOpen, toggleAssistant] = useRemembered(ASSISTANT_KEY)
  const [sidebarOpen, , toggleSidebar] = useRemembered(SIDEBAR_KEY)

  const value = useMemo(
    () => ({ assistantOpen, toggleAssistant, setAssistantOpen, sidebarOpen, toggleSidebar }),
    [assistantOpen, toggleAssistant, setAssistantOpen, sidebarOpen, toggleSidebar],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useShell = () => useContext(Ctx)
