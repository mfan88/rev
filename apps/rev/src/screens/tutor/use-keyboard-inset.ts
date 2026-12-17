/**
 * `useKeyboardInset(root, safeBottom)`: how far the iOS keyboard reaches over `root`, so the
 * tutor sheet can pad its bottom and keep the composer just above the keyboard.
 *
 * `KeyboardAvoidingView` gets this wrong inside a form sheet: it compares the keyboard's screen
 * position with its own frame in sheet coordinates, so it under-pads by the sheet's offset from
 * the top of the screen and the keyboard covers the field. Measuring `root` in window coordinates
 * when the keyboard moves gives the real overlap at any detent.
 *
 * The result already takes off `safeBottom` (the home-indicator inset the screen pads with),
 * since the keyboard covers that strip too. iOS only; Android resizes the window itself.
 */
import { type ComponentRef, type RefObject, useEffect, useRef, useState } from 'react'
import { Keyboard, type KeyboardEvent, Platform, type View } from 'react-native'

type Root = RefObject<ComponentRef<typeof View> | null>

export function useKeyboardInset(root: Root, safeBottom: number): number {
  const [inset, setInset] = useState(0)
  const last = useRef(0)

  useEffect(() => {
    if (Platform.OS !== 'ios') return
    const apply = (e: KeyboardEvent, next: number) => {
      if (next === last.current) return
      last.current = next
      Keyboard.scheduleLayoutAnimation(e)
      setInset(next)
    }
    const place = (e: KeyboardEvent, open: boolean) => {
      const node = root.current
      if (!open || !node) return apply(e, 0)
      node.measureInWindow((_x, y, _w, h) =>
        apply(e, Math.max(0, Math.round(y + h - e.endCoordinates.screenY - safeBottom))),
      )
    }
    // `root` keeps its full height (the inset is padding inside it), so measuring again after
    // the keyboard settles also catches a sheet that grew to a taller detent meanwhile.
    const subs = [
      Keyboard.addListener('keyboardWillChangeFrame', (e) => place(e, true)),
      Keyboard.addListener('keyboardDidShow', (e) => place(e, true)),
      Keyboard.addListener('keyboardWillHide', (e) => place(e, false)),
    ]
    return () => {
      for (const s of subs) s.remove()
    }
  }, [root, safeBottom])

  return inset
}
