import { useLocalSearchParams } from 'expo-router'
import { Flashcards } from '@/screens/practice/cards'

/** `/course/SE3309/cards?unit=`: FSRS flashcards, due first; `unit` keeps to one unit's cards. */
export default function CardsRoute() {
  const { code, unit } = useLocalSearchParams<{ code: string; unit?: string }>()
  return <Flashcards code={code} unit={unit} />
}
