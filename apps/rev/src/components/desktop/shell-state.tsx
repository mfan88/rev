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

const KEY = 'desktop.assistantOpen'

type Shell = {
  assistantOpen: boolean
  toggleAssistant: () => void
  setAssistantOpen: (v: boolean) => void
}

const Ctx = createContext<Shell>({
  assistantOpen: true,
  toggleAssistant: () => {},
  setAssistantOpen: () => {},
})

/** Desktop chrome state: whether the assistant panel is open (default open, remembered). */
export function ShellProvider({ children }: { children: ReactNode }) {
  const [assistantOpen, setOpen] = useState(true)

  useEffect(() => {
    readJson<boolean>(KEY, true).then(setOpen)
  }, [])

  const setAssistantOpen = useCallback((v: boolean) => {
    setOpen(v)
    writeJson(KEY, v)
  }, [])
  const toggleAssistant = useCallback(() => {
    setOpen((o) => {
      writeJson(KEY, !o)
      return !o
    })
  }, [])

  const value = useMemo(
    () => ({ assistantOpen, toggleAssistant, setAssistantOpen }),
    [assistantOpen, toggleAssistant, setAssistantOpen],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useShell = () => useContext(Ctx)
