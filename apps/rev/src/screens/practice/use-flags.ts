/** The flagged questions of one course, loaded from local storage and saved on every change. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { readJson, writeJson } from '@/lib/storage'
import { flagsKey, parseFlags, toggleFlag } from './lib/flags'

export function useFlags(code: string) {
  const [flags, setFlags] = useState<string[]>([])
  const current = useRef<string[]>([])

  useEffect(() => {
    let live = true
    current.current = []
    setFlags([])
    readJson<unknown>(flagsKey(code), []).then((raw) => {
      if (!live) return
      current.current = parseFlags(raw)
      setFlags(current.current)
    })
    return () => {
      live = false
    }
  }, [code])

  const toggle = useCallback(
    (id: string) => {
      const next = toggleFlag(current.current, id)
      current.current = next
      setFlags(next)
      void writeJson(flagsKey(code), next)
    },
    [code],
  )

  return { flags, toggle }
}
