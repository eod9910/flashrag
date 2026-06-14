"use client"

import { create } from "zustand"

export type EditorLanguage = 
  | "javascript" 
  | "typescript" 
  | "python" 
  | "java" 
  | "csharp" 
  | "html" 
  | "css" 
  | "json"

// Sample code snippets for each language
const sampleCode: Record<EditorLanguage, string> = {
  javascript: `// JavaScript example
function greet(name) {
  return \`Hello, \${name}!\`;
}

console.log(greet("World"));`,

  typescript: `// TypeScript example
function greet(name: string): string {
  return \`Hello, \${name}!\`;
}

console.log(greet("World"));`,

  python: `# Python example
def greet(name):
    return f"Hello, {name}!"

print(greet("World"))`,

  java: `// Java example
public class HelloWorld {
    public static void main(String[] args) {
        System.out.println(greet("World"));
    }
    
    public static String greet(String name) {
        return "Hello, " + name + "!";
    }
}`,

  csharp: `// C# example
using System;

class Program {
    static void Main() {
        Console.WriteLine(Greet("World"));
    }
    
    static string Greet(string name) {
        return $"Hello, {name}!";
    }
}`,

  html: `<!DOCTYPE html>
<html>
<head>
    <title>Hello World</title>
</head>
<body>
    <h1>Hello, World!</h1>
    <p>Welcome to my webpage.</p>
</body>
</html>`,

  css: `/* CSS example */
body {
    font-family: Arial, sans-serif;
    margin: 0;
    padding: 20px;
    background-color: #f5f5f5;
}

h1 {
    color: #333;
    text-align: center;
}`,

  json: `{
  "name": "John Doe",
  "age": 30,
  "isStudent": false,
  "courses": ["JavaScript", "Python", "React"],
  "address": {
    "city": "New York",
    "zipCode": "10001"
  }
}`
}

interface EditorState {
  language: EditorLanguage
  code: string
  isExecuting: boolean
  output: string
  setLanguage: (language: EditorLanguage) => void
  setCode: (code: string) => void
  executeCode: () => void
  clearOutput: () => void
}

export const useEditorStore = create<EditorState>((set) => ({
  language: "javascript",
  code: sampleCode.javascript,
  isExecuting: false,
  output: "",
  
  setLanguage: (language) => set((state) => ({ 
    language, 
    code: state.code === sampleCode[state.language] 
      ? sampleCode[language] 
      : state.code 
  })),
  
  setCode: (code) => set({ code }),
  
  executeCode: () => {
    set({ isExecuting: true })
    
    // Mock execution - In a real implementation, this would call a backend API
    setTimeout(() => {
      set((state) => {
        let output = ""
        
        switch (state.language) {
          case "javascript":
          case "typescript":
            output = "Hello, World!\n> Execution completed successfully."
            break
          case "python":
            output = "Hello, World!\n>>> Execution completed successfully."
            break
          case "java":
            output = "Hello, World!\nExecution completed successfully."
            break
          case "csharp":
            output = "Hello, World!\nExecution completed successfully."
            break
          default:
            output = "Code execution is not supported for this language yet."
        }
        
        return { isExecuting: false, output }
      })
    }, 1000)
  },
  
  clearOutput: () => set({ output: "" })
})) 