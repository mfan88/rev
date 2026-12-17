import { useLocalSearchParams } from 'expo-router'
import { ExamById } from '@/screens/practice/exam-routes'

/** `/course/SE3309/exam/<id>`: one published exam (Learn's `#/mocks/<id>` links land here). */
export default function ExamRoute() {
  const { code, id } = useLocalSearchParams<{ code: string; id: string }>()
  return <ExamById code={code} id={id} />
}
