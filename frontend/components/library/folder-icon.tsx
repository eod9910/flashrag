import {
  Folder,
  FolderOpen,
  BookOpen,
  FlaskConical,
  Calculator,
  Globe,
  GraduationCap,
  Music,
  Palette,
  Code,
  Cpu,
  Heart,
  Star,
  Bookmark,
  FileText,
  Lightbulb,
  Target,
  Trophy,
  Users,
  Briefcase,
} from "lucide-react"

const iconMap: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  folder: Folder,
  "folder-open": FolderOpen,
  book: BookOpen,
  "book-open": BookOpen,
  flask: FlaskConical,
  calculator: Calculator,
  globe: Globe,
  "graduation-cap": GraduationCap,
  music: Music,
  palette: Palette,
  code: Code,
  cpu: Cpu,
  heart: Heart,
  star: Star,
  bookmark: Bookmark,
  "file-text": FileText,
  lightbulb: Lightbulb,
  target: Target,
  trophy: Trophy,
  users: Users,
  briefcase: Briefcase,
}

interface FolderIconProps {
  icon: string
  color: string
  /** Edge length of the tinted square, in Tailwind sizing units. */
  size?: "sm" | "md" | "lg"
}

const boxSize = { sm: "h-7 w-7", md: "h-10 w-10", lg: "h-12 w-12" }
const glyphSize = { sm: "h-3.5 w-3.5", md: "h-5 w-5", lg: "h-6 w-6" }

export function FolderIcon({ icon, color, size = "md" }: FolderIconProps) {
  const Glyph = iconMap[icon] || FileText
  return (
    <div
      className={`${boxSize[size]} shrink-0 rounded-lg flex items-center justify-center`}
      style={{ backgroundColor: color + "20" }}
    >
      <Glyph className={glyphSize[size]} style={{ color }} />
    </div>
  )
}
