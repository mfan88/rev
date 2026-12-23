import { type Href, Redirect, useRouter } from 'expo-router'
import { useCallback, useRef } from 'react'
import { markLandingSeen } from '@/components/desktop'
import { useLayout } from '@/hooks/use-layout'
import { useSession } from '@/lib/session-context'
import { Landing } from '@/screens/landing'

export default function WelcomeRoute() {
  const router = useRouter()
  const { status } = useSession()
  const { wide } = useLayout()
  const left = useRef(false)
  const open = useCallback(
    (to: string) => {
      if (left.current) return
      left.current = true
      markLandingSeen()
      if (status !== 'paired') return router.replace('/pair')
      // Home goes underneath, so Back from the opened screen lands there.
      router.replace('/')
      if (to !== '/') router.push(to as Href)
    },
    [router, status],
  )
  if (!wide) return <Redirect href={status === 'paired' ? '/' : '/pair'} />
  return <Landing paired={status === 'paired'} onOpen={open} />
}
