import { useCallback, useEffect, useState } from 'react'
import { readJson, writeJson } from '@/lib/storage'

const KEY = 'home.pins'

/** Pinned course codes, kept on this device. */
export function usePins() {
  const [pins, setPins] = useState<string[]>([])
  useEffect(() => {
    readJson<string[]>(KEY, []).then(setPins)
  }, [])
  const toggle = useCallback((code: string) => {
    setPins((p) => {
      const next = p.includes(code) ? p.filter((c) => c !== code) : [...p, code]
      void writeJson(KEY, next)
      return next
    })
  }, [])
  return { pins, toggle }
}
