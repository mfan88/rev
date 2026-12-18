/**
 * The Figma icon set: Phosphor, regular weight (sparkle also in fill). Icons are imported one
 * file at a time so the bundle carries only these, not all of Phosphor. To add one, import it
 * here and add it to `icons`; screens use `<Icon name="…" />` and never import Phosphor.
 */
import type { Icon as PhosphorIcon } from 'phosphor-react-native'
import { ArrowRightIcon } from 'phosphor-react-native/src/icons/ArrowRight'
import { ArrowUpIcon } from 'phosphor-react-native/src/icons/ArrowUp'
import { AtomIcon } from 'phosphor-react-native/src/icons/Atom'
import { BellIcon } from 'phosphor-react-native/src/icons/Bell'
import { BookmarkSimpleIcon } from 'phosphor-react-native/src/icons/BookmarkSimple'
import { BookOpenTextIcon } from 'phosphor-react-native/src/icons/BookOpenText'
import { BooksIcon } from 'phosphor-react-native/src/icons/Books'
import { CalculatorIcon } from 'phosphor-react-native/src/icons/Calculator'
import { CardsIcon } from 'phosphor-react-native/src/icons/Cards'
import { CaretDownIcon } from 'phosphor-react-native/src/icons/CaretDown'
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft'
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight'
import { ChartBarIcon } from 'phosphor-react-native/src/icons/ChartBar'
import { ChartLineUpIcon } from 'phosphor-react-native/src/icons/ChartLineUp'
import { ChatCircleDotsIcon } from 'phosphor-react-native/src/icons/ChatCircleDots'
import { CheckIcon } from 'phosphor-react-native/src/icons/Check'
import { CheckCircleIcon } from 'phosphor-react-native/src/icons/CheckCircle'
import { ClockIcon } from 'phosphor-react-native/src/icons/Clock'
import { ClockCountdownIcon } from 'phosphor-react-native/src/icons/ClockCountdown'
import { CompassIcon } from 'phosphor-react-native/src/icons/Compass'
import { CopyIcon } from 'phosphor-react-native/src/icons/Copy'
import { DatabaseIcon } from 'phosphor-react-native/src/icons/Database'
import { DotsThreeIcon } from 'phosphor-react-native/src/icons/DotsThree'
import { ExamIcon } from 'phosphor-react-native/src/icons/Exam'
import { FireIcon } from 'phosphor-react-native/src/icons/Fire'
import { FlagIcon } from 'phosphor-react-native/src/icons/Flag'
import { FunctionIcon } from 'phosphor-react-native/src/icons/Function'
import { GearSixIcon } from 'phosphor-react-native/src/icons/GearSix'
import { GlobeIcon } from 'phosphor-react-native/src/icons/Globe'
import { GraduationCapIcon } from 'phosphor-react-native/src/icons/GraduationCap'
import { HouseIcon } from 'phosphor-react-native/src/icons/House'
import { KanbanIcon } from 'phosphor-react-native/src/icons/Kanban'
import { LightbulbIcon } from 'phosphor-react-native/src/icons/Lightbulb'
import { ListChecksIcon } from 'phosphor-react-native/src/icons/ListChecks'
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass'
import { MicrophoneIcon } from 'phosphor-react-native/src/icons/Microphone'
import { MoonIcon } from 'phosphor-react-native/src/icons/Moon'
import { PaperPlaneRightIcon } from 'phosphor-react-native/src/icons/PaperPlaneRight'
import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple'
import { PercentIcon } from 'phosphor-react-native/src/icons/Percent'
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus'
import { ShareNetworkIcon } from 'phosphor-react-native/src/icons/ShareNetwork'
import { SidebarSimpleIcon } from 'phosphor-react-native/src/icons/SidebarSimple'
import { SparkleIcon } from 'phosphor-react-native/src/icons/Sparkle'
import { TargetIcon } from 'phosphor-react-native/src/icons/Target'
import { TimerIcon } from 'phosphor-react-native/src/icons/Timer'
import { TrophyIcon } from 'phosphor-react-native/src/icons/Trophy'
import { UploadSimpleIcon } from 'phosphor-react-native/src/icons/UploadSimple'
import { WarningIcon } from 'phosphor-react-native/src/icons/Warning'
import { XIcon } from 'phosphor-react-native/src/icons/X'
import { useTheme } from '@/hooks/use-theme'
import type { Colors } from '@/theme/tokens'

const icons = {
  'arrow-right': ArrowRightIcon,
  'arrow-up': ArrowUpIcon,
  atom: AtomIcon,
  bell: BellIcon,
  'book-open-text': BookOpenTextIcon,
  'bookmark-simple': BookmarkSimpleIcon,
  books: BooksIcon,
  calculator: CalculatorIcon,
  cards: CardsIcon,
  'caret-down': CaretDownIcon,
  'caret-left': CaretLeftIcon,
  'caret-right': CaretRightIcon,
  'chart-bar': ChartBarIcon,
  'chart-line-up': ChartLineUpIcon,
  'chat-circle-dots': ChatCircleDotsIcon,
  'check-circle': CheckCircleIcon,
  check: CheckIcon,
  clock: ClockIcon,
  'clock-countdown': ClockCountdownIcon,
  compass: CompassIcon,
  copy: CopyIcon,
  database: DatabaseIcon,
  'dots-three': DotsThreeIcon,
  exam: ExamIcon,
  fire: FireIcon,
  flag: FlagIcon,
  function: FunctionIcon,
  gear: GearSixIcon,
  globe: GlobeIcon,
  'graduation-cap': GraduationCapIcon,
  house: HouseIcon,
  kanban: KanbanIcon,
  lightbulb: LightbulbIcon,
  'list-checks': ListChecksIcon,
  'magnifying-glass': MagnifyingGlassIcon,
  microphone: MicrophoneIcon,
  moon: MoonIcon,
  'paper-plane-right': PaperPlaneRightIcon,
  'pencil-simple': PencilSimpleIcon,
  percent: PercentIcon,
  plus: PlusIcon,
  'share-network': ShareNetworkIcon,
  'sidebar-simple': SidebarSimpleIcon,
  sparkle: SparkleIcon,
  target: TargetIcon,
  timer: TimerIcon,
  trophy: TrophyIcon,
  'upload-simple': UploadSimpleIcon,
  warning: WarningIcon,
  x: XIcon,
} satisfies Record<string, PhosphorIcon>

export type IconName = keyof typeof icons

type Props = {
  name: IconName
  size?: number
  /** A color token name; defaults to `textPrimary`. */
  color?: keyof Colors
  /** `fill` is used for sparkle-fill. */
  weight?: 'regular' | 'fill'
}

export function Icon({ name, size = 22, color = 'textPrimary', weight = 'regular' }: Props) {
  const { colors } = useTheme()
  const Glyph = icons[name]
  return <Glyph size={size} color={colors[color]} weight={weight} />
}
