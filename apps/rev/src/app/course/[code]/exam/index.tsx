import { useLocalSearchParams } from 'expo-router'
import { ExamList } from '@/screens/practice/exam-list'

/** `/course/SE3309/exam`: published exams and mock exams drawn from the question banks. */
export default function ExamListRoute() {
  const { code } = useLocalSearchParams<{ code: string }>()
  return <ExamList code={code} />
}
