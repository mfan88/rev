import { useLocalSearchParams } from 'expo-router'
import { CourseGrade } from '@/screens/course-grade'

export default function CourseGradeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <CourseGrade id={id} />
}
