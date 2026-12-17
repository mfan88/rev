import { useLocalSearchParams } from 'expo-router'
import { Practice } from '@/screens/practice'

/** `/course/SE3309/practice?deck=practice|cards&item=…`. */
export default function PracticeRoute() {
  const { code, deck, item } = useLocalSearchParams<{
    code: string
    deck?: string
    item?: string
  }>()
  return <Practice code={code} deck={deck} item={item} />
}
