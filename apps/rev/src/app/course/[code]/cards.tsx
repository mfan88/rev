import { useLocalSearchParams } from 'expo-router'
import { Flashcards } from '@/screens/practice/cards'

/** `/course/SE3309/cards`: FSRS flashcards, due first. */
export default function CardsRoute() {
  const { code } = useLocalSearchParams<{ code: string }>()
  return <Flashcards code={code} />
}
