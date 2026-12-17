import { useMemo } from 'react'
import { useGrades } from '@/screens/grades/store'
import { type Finals, finalsFrom, packCode } from './courses'

/** Exam dates to show: the built-in defaults, overridden by the exams saved on grade courses. */
export function useFinals(): Finals {
  const { courses } = useGrades()
  return useMemo(() => finalsFrom(courses), [courses])
}

/** The grade course for a pack course ("SE3309" → the "SE 3309A" grade course), if there is one. */
export function useGradeCourseFor(code: string) {
  const { courses } = useGrades()
  return useMemo(() => courses.find((c) => packCode(c.code) === code), [courses, code])
}
