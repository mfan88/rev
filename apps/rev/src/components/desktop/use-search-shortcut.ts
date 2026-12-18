import { type Href, usePathname, useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'

/**
 * Mac/web only: ⌘K (Ctrl+K elsewhere) opens search from any screen, and Esc on the search screen
 * goes back to where you were. Does nothing on iPhone, where there is no `window` keyboard.
 */
export function useSearchShortcut(enabled: boolean) {
  const router = useRouter()
  const pathname = usePathname()
  const onSearch = useRef(false)
  onSearch.current = pathname === '/search'

  useEffect(() => {
    const w = globalThis as { addEventListener?: Window['addEventListener'] }
    if (!enabled || typeof w.addEventListener !== 'function') return
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!onSearch.current) router.navigate('/search' as Href)
        return
      }
      if (e.key === 'Escape' && onSearch.current && !e.isComposing) {
        e.preventDefault()
        if (router.canGoBack()) router.back()
        else router.navigate('/' as Href)
      }
    }
    // Capture phase: the search field would otherwise see Esc first.
    w.addEventListener('keydown', onKey, true)
    return () => globalThis.removeEventListener?.('keydown', onKey, true)
  }, [enabled, router])
}
