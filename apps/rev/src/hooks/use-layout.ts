import { Platform, useWindowDimensions } from 'react-native'
import { layoutFor } from './layout'

/** The window width and whether the desktop sidebar (`wide`) and assistant panel (`full`) fit. */
export function useLayout(): { width: number; wide: boolean; full: boolean } {
  const { width } = useWindowDimensions()
  return layoutFor(Platform.OS, width)
}
