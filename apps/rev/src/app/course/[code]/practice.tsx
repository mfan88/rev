import { useLocalSearchParams } from 'expo-router'
import { Practice } from '@/screens/practice'

/**
 * `/course/SE3309/practice`: the practice hub. `?deck=practice|diagrams|section:<bank>:<id>`
 * and/or `?item=<id>` open a round (at that question); `?exam=<id>` opens that exam.
 */
export default function PracticeRoute() {
  const { code, deck, item, exam } = useLocalSearchParams<{
    code: string
    deck?: string
    item?: string
    exam?: string
  }>()
  return <Practice code={code} deck={deck} item={item} exam={exam} />
}
