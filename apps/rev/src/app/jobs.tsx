import { useLocalSearchParams } from 'expo-router'
import { Jobs } from '@/screens/jobs'

/** Study pack jobs: `/jobs`, or `/jobs?course=SE3352` for one course. */
export default function JobsRoute() {
  const { course } = useLocalSearchParams<{ course?: string }>()
  return <Jobs course={course} />
}
