import { SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { DashboardPage } from "@/app/dashboard/page"
import { EditorLayout } from "@/components/editor/editor-layout"
import { ThemeProvider } from "@/components/theme-provider"

// Example of a container component in the host application
export function CodeCompanionContainer({ page = "dashboard" }: { page?: string }) {
  // This would be replaced by your application's routing/state management
  const renderPage = () => {
    switch (page) {
      case "dashboard":
        return <DashboardPage />
      case "editor":
        return <EditorLayout />
      // Add other pages as needed
      default:
        return <DashboardPage />
    }
  }

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <SidebarProvider defaultOpen={true}>
        <div className="flex min-h-screen">
          <AppSidebar />
          <main className="flex-1 w-full p-4 md:p-6 lg:p-8 overflow-x-hidden">{renderPage()}</main>
        </div>
      </SidebarProvider>
    </ThemeProvider>
  )
}

// Example of how to use individual components
export function CustomEditorView() {
  return (
    <div className="h-screen flex flex-col">
      <div className="flex-1">
        <EditorLayout />
      </div>
    </div>
  )
}
