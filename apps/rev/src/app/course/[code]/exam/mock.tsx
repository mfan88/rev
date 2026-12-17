import { useLocalSearchParams } from 'expo-router'
import { MockExam } from '@/screens/practice/exam-routes'

/** `/course/SE3309/exam/mock?bank=final&seed=k3x9qa&mix=mixed`: a seeded mock from a bank. */
export default function MockRoute() {
  const { code, bank, seed, mix } = useLocalSearchParams<{
    code: string
    bank: string
    seed: string
    mix?: string
  }>()
  return <MockExam code={code} bank={bank} seed={seed} mix={mix} />
}
