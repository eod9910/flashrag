"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { ModeToggle } from "@/components/mode-toggle"
import {
  BookOpen,
  Brain,
  FileText,
  Home,
  LayoutDashboard,
  LineChart,
  LogOut,
  Network,
  PenTool,
  Search,
  Settings,
  Upload,
  User,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  ShieldCheck,
  Navigation,
  Code,
  Plus,
  Folder,
  FlaskConical,
  Calculator,
  Globe,
  GraduationCap,
  Music,
  Palette,
  Cpu,
  Heart,
  Star,
  Bookmark,
  Lightbulb,
  Target,
  Trophy,
  Users,
  Briefcase,
} from "lucide-react"
import { useLibrary } from "@/lib/library-context"
import { SidebarFolderTree } from "@/components/library/sidebar-folder-tree"

// Icon mapping for dynamic folders
const folderIconMap: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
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

export function AppSidebar() {
  const pathname = usePathname()
  const [isAdmin] = useState(true) // In a real app, this would come from auth state
  const [sectionsState, setSectionsState] = useState({
    navigation: true, // Default expanded
    library: true,    // Default expanded
    admin: false      // Default collapsed
  })
  
  // Dynamic folders from virtual file system (shared context)
  const { folders, loading: foldersLoading } = useLibrary()
  
  // Top-level folders for sidebar display
  const topLevelFolders = folders

  const isActive = (path: string) => {
    return pathname === path
  }

  // Check if current path is in a specific section
  const isInSection = (section: string, paths: string[]) => {
    return paths.some(path => pathname === path || pathname.startsWith(path + '/'))
  }

  // Set up the paths for each section
  const sectionPaths = {
    navigation: ['/', '/dashboard', '/study', '/query', '/progress', '/knowledge-graph', '/upload', '/calculator', '/code-learning'],
    library: ['/subjects'],
    admin: ['/admin', '/settings', '/profile']
  }

  // Toggle a section's expanded state
  const toggleSection = (section: keyof typeof sectionsState) => {
    setSectionsState(prev => ({
      ...prev,
      [section]: !prev[section]
    }))
  }

  // Auto-expand sections based on active path
  useEffect(() => {
    Object.entries(sectionPaths).forEach(([section, paths]) => {
      if (isInSection(section, paths) && !sectionsState[section as keyof typeof sectionsState]) {
        setSectionsState(prev => ({
          ...prev,
          [section]: true
        }))
      }
    })
  }, [pathname])

  // Collapsible section header component
  const SectionHeader = ({ 
    title, 
    section, 
    icon 
  }: { 
    title: string, 
    section: keyof typeof sectionsState, 
    icon: React.ReactNode 
  }) => (
    <div 
      className="flex items-center justify-between cursor-pointer px-4 py-2 h-9 hover:bg-muted/50 transition-colors"
      onClick={() => toggleSection(section)}
    >
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-sm font-medium">{title}</span>
      </div>
      {sectionsState[section] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
    </div>
  )
  
  // Library section header - clickable title navigates, chevron toggles expand
  const LibrarySectionHeader = () => (
    <div className="flex items-center justify-between px-4 py-2 h-9 hover:bg-muted/50 transition-colors">
      <Link 
        href="/library" 
        className="flex items-center gap-2 flex-1"
        onClick={(e) => e.stopPropagation()}
      >
        <FolderOpen size={16} className="text-muted-foreground" />
        <span className={`text-sm font-medium ${pathname.startsWith('/library') ? 'text-primary' : ''}`}>
          Library
        </span>
      </Link>
      <button
        onClick={() => toggleSection('library')}
        className="p-1 rounded hover:bg-muted"
      >
        {sectionsState.library ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
    </div>
  )

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-4 py-2">
          <Brain className="h-6 w-6 text-primary" />
          <div className="font-bold text-xl">FlashRAG</div>
        </div>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent className="py-0">
        {/* Navigation Section */}
        <div>
          <SectionHeader 
            title="Navigation" 
            section="navigation" 
            icon={<Navigation size={16} className="text-muted-foreground" />} 
          />
          <SidebarSeparator className="mt-0" />
          {sectionsState.navigation && (
            <SidebarGroup className="py-1">
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={isActive("/")}>
                      <Link href="/">
                        <Home />
                        <span>Home</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={isActive("/dashboard")}>
                      <Link href="/dashboard">
                        <LayoutDashboard />
                        <span>Dashboard</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={isActive("/study/writing-mode") || pathname.startsWith("/study/")}>
                      <Link href="/study/writing-mode">
                        <PenTool />
                        <span>Flashcard Module</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={isActive("/query") || pathname.startsWith("/query/")}>
                      <Link href="/query">
                        <Search />
                        <span>Query Module</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={isActive("/calculator") || pathname.startsWith("/calculator/")}>
                      <Link href="/calculator">
                        <Navigation className="h-4 w-4" />
                        <span>Mathematics Module</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={isActive("/code-learning/ai-tutor") || pathname.startsWith("/code-learning/")}>
                      <Link href="/code-learning/ai-tutor">
                        <Code className="h-4 w-4" />
                        <span>Code Learning Module</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={isActive("/upload") || pathname.startsWith("/upload/")}>
                      <Link href="/upload">
                        <Upload />
                        <span>Document Module</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </div>

        {/* Library Section */}
        <div>
          <LibrarySectionHeader />
          <SidebarSeparator className="mt-0" />
          {sectionsState.library && (
            <SidebarGroup className="py-1">
              <SidebarGroupContent>
                {/* Expandable folder tree */}
                <SidebarFolderTree folders={topLevelFolders} loading={foldersLoading} />
                
                {/* Add/Manage subjects link */}
                <SidebarMenu className="mt-2">
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={isActive("/upload/subjects")}>
                      <Link href="/upload/subjects" className="text-muted-foreground hover:text-foreground">
                        <Plus className="h-4 w-4" />
                        <span>Manage Subjects</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </div>
      </SidebarContent>
      
      {/* Admin Section */}
      <SidebarFooter className="pt-0">
        {isAdmin && (
          <div>
            <SectionHeader 
              title="Admin" 
              section="admin"
              icon={<ShieldCheck size={16} className="text-muted-foreground" />}
            />
            <SidebarSeparator className="mt-0" />
            {sectionsState.admin && (
              <SidebarGroup className="py-1">
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild isActive={isActive("/admin")}>
                        <Link href="/admin">
                          <LayoutDashboard />
                          <span>Admin Dashboard</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild isActive={isActive("/settings")}>
                        <Link href="/settings">
                          <Settings />
                          <span>Settings</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild isActive={isActive("/profile")}>
                        <Link href="/profile">
                          <User />
                          <span>Profile</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
          </div>
        )}
        <div className="p-4 flex justify-end">
          <ModeToggle />
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
