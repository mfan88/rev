import { useLocalSearchParams } from 'expo-router'
import { Tutor } from '@/screens/tutor'

/** The AI tutor sheet: `/tutor?course=SE3309&section=…&item=…`, presented as a form sheet. */
export default function TutorRoute() {
  const { course, section, item } = useLocalSearchParams<{
    course: string
    section?: string
    item?: string
  }>()
  return <Tutor course={course} section={section} item={item} />
}
