import { useLocalSearchParams } from 'expo-router'
import { Learn } from '@/screens/learn'

/** `/course/SE3309?section=…` opens Learn at a section. */
export default function LearnRoute() {
  const { code, section } = useLocalSearchParams<{ code: string; section?: string }>()
  return <Learn code={code} section={section} />
}
