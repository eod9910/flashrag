// Main export file for integration with other applications

// Core components
export { AppSidebar } from "@/components/app-sidebar"
export { DashboardLayout } from "@/components/dashboard/dashboard-layout"
export { ExerciseCard } from "@/components/dashboard/exercise-card"
export { CodeEditor } from "@/components/editor/code-editor"
export { Terminal } from "@/components/editor/terminal"
export { AIAssistant } from "@/components/editor/ai-assistant"
export { EditorHeader } from "@/components/editor/editor-header"
export { EditorSidebar } from "@/components/editor/editor-sidebar"
export { EditorLayout } from "@/components/editor/editor-layout"

// Pages as components
export { default as DashboardPage } from "@/app/dashboard/page"
export { default as EditorPage } from "@/app/editor/page"
export { default as ExercisesPage } from "@/app/exercises/page"
export { default as ProfilePage } from "@/app/profile/page"
export { default as ProgressPage } from "@/app/progress/page"
export { default as AuthPage } from "@/app/auth/page"

// Stores
export { useEditorStore } from "@/store/editor-store"
export { useSocketStore } from "@/store/socket-store"

// Utilities
export { cn } from "@/lib/utils"
export { useIsMobile } from "@/hooks/use-mobile"
export { useToast } from "@/hooks/use-toast"
