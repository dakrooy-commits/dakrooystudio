import { View } from 'react-native'
import House from 'lucide-react-native/icons/house'
import Lightbulb from 'lucide-react-native/icons/lightbulb'
import Plus from 'lucide-react-native/icons/plus'
import LayoutGrid from 'lucide-react-native/icons/layout-grid'
import Calendar from 'lucide-react-native/icons/calendar'
import Bookmark from 'lucide-react-native/icons/bookmark'
import ChartLine from 'lucide-react-native/icons/chart-line'
import Archive from 'lucide-react-native/icons/archive'
import Settings from 'lucide-react-native/icons/settings'
import Search from 'lucide-react-native/icons/search'
import X from 'lucide-react-native/icons/x'
import Check from 'lucide-react-native/icons/check'
import ChevronLeft from 'lucide-react-native/icons/chevron-left'
import ChevronRight from 'lucide-react-native/icons/chevron-right'
import ChevronDown from 'lucide-react-native/icons/chevron-down'
import Lock from 'lucide-react-native/icons/lock'
import LockOpen from 'lucide-react-native/icons/lock-open'
import Clock from 'lucide-react-native/icons/clock'
import Star from 'lucide-react-native/icons/star'
import Trash2 from 'lucide-react-native/icons/trash-2'
import Copy from 'lucide-react-native/icons/copy'
import ExternalLink from 'lucide-react-native/icons/external-link'
import Image from 'lucide-react-native/icons/image'
import ArrowUp from 'lucide-react-native/icons/arrow-up'
import ArrowDown from 'lucide-react-native/icons/arrow-down'
import Ellipsis from 'lucide-react-native/icons/ellipsis'
import Pin from 'lucide-react-native/icons/pin'
import Volume2 from 'lucide-react-native/icons/volume-2'
import Link from 'lucide-react-native/icons/link'
import Undo2 from 'lucide-react-native/icons/undo-2'
import Maximize2 from 'lucide-react-native/icons/maximize-2'
import Minimize2 from 'lucide-react-native/icons/minimize-2'
import Scissors from 'lucide-react-native/icons/scissors'
import Download from 'lucide-react-native/icons/download'
import Upload from 'lucide-react-native/icons/upload'
import Folder from 'lucide-react-native/icons/folder'
import RotateCcw from 'lucide-react-native/icons/rotate-ccw'
import Play from 'lucide-react-native/icons/play'
import Pencil from 'lucide-react-native/icons/pencil'
import List from 'lucide-react-native/icons/list'
import Mic from 'lucide-react-native/icons/mic'
import GripVertical from 'lucide-react-native/icons/grip-vertical'
import TriangleAlert from 'lucide-react-native/icons/triangle-alert'
import CircleAlert from 'lucide-react-native/icons/circle-alert'
import Send from 'lucide-react-native/icons/send'
import Layers from 'lucide-react-native/icons/layers'
import Flag from 'lucide-react-native/icons/flag'
import Cloud from 'lucide-react-native/icons/cloud'
import CloudOff from 'lucide-react-native/icons/cloud-off'

import Film from 'lucide-react-native/icons/film'
import Award from 'lucide-react-native/icons/award'
import Target from 'lucide-react-native/icons/target'
import Package from 'lucide-react-native/icons/package'
import Repeat from 'lucide-react-native/icons/repeat'
import Flame from 'lucide-react-native/icons/flame'
import CalendarCheck from 'lucide-react-native/icons/calendar-check'
import Users from 'lucide-react-native/icons/users'
import TrendingUp from 'lucide-react-native/icons/trending-up'
import Crown from 'lucide-react-native/icons/crown'
import Eye from 'lucide-react-native/icons/eye'
import Gem from 'lucide-react-native/icons/gem'
import Zap from 'lucide-react-native/icons/zap'
import FlaskConical from 'lucide-react-native/icons/flask-conical'
import Microscope from 'lucide-react-native/icons/microscope'
import Sunrise from 'lucide-react-native/icons/sunrise'
import Heart from 'lucide-react-native/icons/heart'
import BookOpen from 'lucide-react-native/icons/book-open'
import Trophy from 'lucide-react-native/icons/trophy'
import Swords from 'lucide-react-native/icons/swords'
import Sparkles from 'lucide-react-native/icons/sparkles'

const ICONS = {
  'house': House,
  'lightbulb': Lightbulb,
  'plus': Plus,
  'layout-grid': LayoutGrid,
  'calendar': Calendar,
  'bookmark': Bookmark,
  'chart-line': ChartLine,
  'archive': Archive,
  'settings': Settings,
  'search': Search,
  'x': X,
  'check': Check,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevron-down': ChevronDown,
  'lock': Lock,
  'lock-open': LockOpen,
  'clock': Clock,
  'star': Star,
  'trash-2': Trash2,
  'copy': Copy,
  'external-link': ExternalLink,
  'image': Image,
  'arrow-up': ArrowUp,
  'arrow-down': ArrowDown,
  'ellipsis': Ellipsis,
  'pin': Pin,
  'film': Film,
  'award': Award,
  'target': Target,
  'package': Package,
  'repeat': Repeat,
  'flame': Flame,
  'calendar-check': CalendarCheck,
  'users': Users,
  'trending-up': TrendingUp,
  'crown': Crown,
  'eye': Eye,
  'gem': Gem,
  'zap': Zap,
  'flask-conical': FlaskConical,
  'microscope': Microscope,
  'sunrise': Sunrise,
  'heart': Heart,
  'book-open': BookOpen,
  'trophy': Trophy,
  'swords': Swords,
  'sparkles': Sparkles,
  'volume-2': Volume2,
  'link': Link,
  'undo-2': Undo2,
  'maximize-2': Maximize2,
  'minimize-2': Minimize2,
  'scissors': Scissors,
  'download': Download,
  'upload': Upload,
  'folder': Folder,
  'rotate-ccw': RotateCcw,
  'play': Play,
  'pencil': Pencil,
  'list': List,
  'mic': Mic,
  'grip-vertical': GripVertical,
  'triangle-alert': TriangleAlert,
  'circle-alert': CircleAlert,
  'send': Send,
  'layers': Layers,
  'flag': Flag,
  'cloud': Cloud,
  'cloud-off': CloudOff,
}
export type IconName = keyof typeof ICONS
export function Icon({ name, size = 20, color, fill }: { name: IconName; size?: number; color: string; fill?: boolean }) {
  const C = ICONS[name]
  return <View aria-hidden style={{ width: size, height: size }}><C size={size} color={color} strokeWidth={2} fill={fill ? color : 'none'} fillOpacity={fill ? 0.35 : 0} /></View>
}
