import { useLocalSearchParams } from 'expo-router'
import { LongAnswers } from '@/screens/long-answers'

export default function LongAnswersRoute() {
  const { code } = useLocalSearchParams<{ code: string }>()
  return <LongAnswers code={code} />
}
