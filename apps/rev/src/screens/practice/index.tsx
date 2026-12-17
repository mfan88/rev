/**
 * 03 · Course · Practice. Stream B owns this folder.
 * - no params: the practice hub (rounds, flashcards, diagrams, bank sections, exams)
 * - `deck` and/or `item`: a mastery round (Figma 11:147); see `decks.ts` for deck names
 * - `exam=<id>` (Learn's mock links): opens that exam
 */
import { Redirect } from 'expo-router'
import { PracticeHub } from './hub'
import { PracticeSession } from './session'

export function Practice({
  code,
  deck,
  item,
  exam,
}: {
  code: string
  deck?: string
  item?: string
  exam?: string
}) {
  if (exam)
    return <Redirect href={{ pathname: '/course/[code]/exam/[id]', params: { code, id: exam } }} />
  if (!deck && !item) return <PracticeHub code={code} />
  return <PracticeSession code={code} deck={deck} item={item} />
}
