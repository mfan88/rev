import { useCallback, useEffect, useState } from 'react'
import { readJson, writeJson } from '@/lib/storage'

/** The section last read in each course, so Learn reopens where you left off. */
export function useLastSection(code: string) {
  const key = `learn.last.${code}`
  const [state, setState] = useState<{ ready: boolean; id?: string }>({ ready: false })
  useEffect(() => {
    let live = true
    setState({ ready: false })
    readJson<string | null>(key, null).then(
      (id) => live && setState({ ready: true, id: id ?? undefined }),
    )
    return () => {
      live = false
    }
  }, [key])
  const remember = useCallback((id: string) => void writeJson(key, id), [key])
  return { ...state, remember }
}
