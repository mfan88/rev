import { type Href, Redirect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { Platform } from 'react-native'
import { AddMaterialDialog } from '@/screens/add-material'

type NavState = { index: number; routes: { name: string; params?: object; state?: NavState }[] }

/** The course of the screen the dialog was opened over, if any. */
function previousCourse(state: NavState | undefined): string | undefined {
  const prev = state?.routes[state.index - 1]
  const code = (prev?.params as { code?: unknown } | undefined)?.code
  return typeof code === 'string' ? code : undefined
}

/** Add course material: Mac and web only (no upload flow on iPhone). `?course=` and `?type=` preselect. */
export default function AddMaterialRoute() {
  const router = useRouter()
  const navigation = useNavigation()
  const { course, type } = useLocalSearchParams<{ course?: string; type?: string }>()
  const close = useCallback(
    () => (router.canGoBack() ? router.back() : router.replace('/' as Href)),
    [router],
  )
  if (Platform.OS !== 'web') return <Redirect href="/" />
  return (
    <AddMaterialDialog
      initialCourse={course ?? previousCourse(navigation.getState() as NavState | undefined)}
      initialType={type}
      onClose={close}
      onProgress={(c) => router.replace(`/jobs?course=${c}` as Href)}
    />
  )
}
