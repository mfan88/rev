/**
 * `useKeyboardInset()`: how much bottom padding keeps a screen's pinned composer (the tutor
 * sheet's, Learn's) just above the iOS keyboard. 0 while the keyboard is closed.
 *
 * Use it on a screen whose bottom is the bottom of the device screen: pad the screen's root by
 * the value and drop the `Screen`'s bottom safe-area edge while it is non-zero.
 *
 * Neither `KeyboardAvoidingView` nor measuring the sheet works inside a react-native-screens form
 * sheet: both read the sheet's frame in sheet coordinates (its top is 0, not its place on screen),
 * so they under-pad and the keyboard covers the field. A form sheet on iPhone is always docked to
 * the bottom of the screen, so the keyboard covers exactly the strip from its top edge to the
 * bottom of the screen; that comes straight from the keyboard event, with no measuring.
 *
 * The value is the whole covered strip, home indicator included, so the screen should drop its
 * bottom safe-area inset while it is non-zero. iOS only; Android resizes the window itself.
 */
import { useEffect, useRef, useState } from 'react'
import { Dimensions, Keyboard, type KeyboardEvent, Platform } from 'react-native'

export function useKeyboardInset(): number {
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
    const show = (e: KeyboardEvent) => {
      const screen = Dimensions.get('screen').height
      // Distance from the keyboard's top edge to the bottom of the screen. A keyboard moving
      // off screen (screenY at or past the bottom) gives 0.
      const covered = Math.max(0, screen - e.endCoordinates.screenY)
      apply(e, Math.round(covered))
    }
    const subs = [
      Keyboard.addListener('keyboardWillShow', show),
      Keyboard.addListener('keyboardWillChangeFrame', show),
      Keyboard.addListener('keyboardDidShow', show),
      Keyboard.addListener('keyboardWillHide', (e) => apply(e, 0)),
      Keyboard.addListener('keyboardDidHide', (e) => apply(e, 0)),
    ]
    return () => {
      for (const s of subs) s.remove()
    }
  }, [])

  return inset
}
