import { create } from "zustand"

interface EditorState {
  language: string
  editorInstance: any | null
  setLanguage: (language: string) => void
  setEditorInstance: (editor: any) => void
}

export const useEditorStore = create<EditorState>((set) => ({
  language: "javascript",
  editorInstance: null,
  setLanguage: (language) => set({ language }),
  setEditorInstance: (editorInstance) => set({ editorInstance }),
}))
