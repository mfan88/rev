import { useLocalSearchParams } from 'expo-router'
import { Tutor } from '@/screens/tutor'

/**
 * The AI tutor sheet, presented as a form sheet:
 * `/tutor?course=SE3309&section=…&item=…&about=Question 4 · BCNF decomposition&q=…`.
 * `about` is the subtitle; `q` is asked straight away.
 */
export default function TutorRoute() {
  const { course, section, item, about, q } = useLocalSearchParams<{
    course: string
    section?: string
    item?: string
    about?: string
    q?: string
  }>()
  return <Tutor course={course} section={section} item={item} about={about} q={q} />
}
