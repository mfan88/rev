import { Redirect } from 'expo-router'
import { landingSeen } from '@/components/desktop'
import { useLayout } from '@/hooks/use-layout'
import { Pair } from '@/screens/pair'

export default function PairRoute() {
  const { wide } = useLayout()
  if (wide && !landingSeen()) return <Redirect href="/welcome" />
  return <Pair />
}
