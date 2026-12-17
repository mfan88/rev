import { Redirect } from 'expo-router'
import { landingSeen } from '@/components/desktop'
import { useLayout } from '@/hooks/use-layout'
import { Home } from '@/screens/home'

export default function HomeRoute() {
  const { wide } = useLayout()
  if (wide && !landingSeen()) return <Redirect href="/welcome" />
  return <Home />
}
