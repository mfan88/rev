import { Redirect, useRouter } from 'expo-router'
import { markLandingSeen } from '@/components/desktop'
import { useLayout } from '@/hooks/use-layout'
import { useSession } from '@/lib/session-context'
import { Landing } from '@/screens/landing'

export default function WelcomeRoute() {
  const router = useRouter()
  const { status } = useSession()
  const { wide } = useLayout()
  if (!wide) return <Redirect href={status === 'paired' ? '/' : '/pair'} />
  return (
    <Landing
      onEnter={() => {
        markLandingSeen()
        router.replace(status === 'paired' ? '/' : '/pair')
      }}
    />
  )
}
