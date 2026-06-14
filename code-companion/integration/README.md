# CodeCompanion Integration Guide

This guide explains how to integrate CodeCompanion components into your existing application.

## Getting Started

1. Install the required dependencies:

\`\`\`bash
npm install next react react-dom tailwindcss shadcn-ui monaco-editor zustand lucide-react
\`\`\`

2. Copy the necessary components and styles from this project into your application.

3. Import the components you need from the integration index:

\`\`\`tsx
import { DashboardPage, AppSidebar, CodeEditor } from './path-to-integration/index';
\`\`\`

## Key Components

### Core Layout Components

- `AppSidebar`: The main navigation sidebar
- `DashboardLayout`: Layout wrapper for dashboard pages
- `EditorLayout`: Layout for the code editor environment

### Feature Components

- `CodeEditor`: Monaco-based code editor
- `Terminal`: Command output display
- `AIAssistant`: AI coding assistant interface
- `ExerciseCard`: Card component for displaying coding exercises

### Pages as Components

All main pages are exported as components that can be used directly or as references:

- `DashboardPage`: Main dashboard with progress cards
- `EditorPage`: Code editor environment
- `ExercisesPage`: Exercise listing and filtering
- `ProfilePage`: User profile management
- `ProgressPage`: Learning progress tracking
- `AuthPage`: Authentication (login/register)

## Integration Examples

### Basic Integration

\`\`\`tsx
import { AppSidebar, DashboardPage } from './path-to-integration/index';
import { SidebarProvider } from './path-to-components/ui/sidebar';

function YourApp() {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen">
        <AppSidebar />
        <main className="flex-1 w-full p-4 md:p-6 lg:p-8 overflow-x-hidden">
          <DashboardPage />
        </main>
      </div>
    </SidebarProvider>
  );
}
\`\`\`

### Custom Integration

You can also use individual components to build custom layouts:

\`\`\`tsx
import { CodeEditor, Terminal, AIAssistant } from './path-to-integration/index';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from './path-to-components/ui/resizable';

function CustomCodeEnvironment() {
  const [code, setCode] = useState('// Your code here');
  
  return (
    <ResizablePanelGroup direction="horizontal">
      <ResizablePanel defaultSize={70}>
        <CodeEditor code={code} onChange={setCode} />
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel defaultSize={30}>
        <ResizablePanelGroup direction="vertical">
          <ResizablePanel defaultSize={60}>
            <Terminal output="Ready..." isRunning={false} />
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel defaultSize={40}>
            <AIAssistant />
          </ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
\`\`\`

## Styling

CodeCompanion uses Tailwind CSS and shadcn/ui components. Make sure to:

1. Include the necessary Tailwind configuration
2. Import the global CSS styles
3. Set up the theme provider for dark/light mode support

## State Management

The application uses Zustand for state management:

- `useEditorStore`: Manages editor state (language, instance)
- `useSocketStore`: Handles real-time connection state

## Notes on Routing

When integrating into your application:

1. Replace Next.js routing with your application's routing system
2. Update any `Link` components or `router.push()` calls to use your routing mechanism
3. Adjust layout components as needed to fit your application structure
