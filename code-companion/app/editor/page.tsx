"use client"

import { EditorLayout } from "@/components/editor/editor-layout"
import { useEffect, useLayoutEffect } from "react"
import { useSocketStore } from "@/store/socket-store"
import { useToast } from "@/hooks/use-toast"

export default function EditorPage() {
  const { connect, disconnect, isConnected } = useSocketStore()
  const { toast } = useToast()

  useEffect(() => {
    connect()

    return () => {
      disconnect()
    }
  }, [connect, disconnect])

  useEffect(() => {
    if (isConnected) {
      toast({
        title: "Connected to server",
        description: "Real-time collaboration is now active",
      })
    }
  }, [isConnected, toast])

  useLayoutEffect(() => {
    // Force a resize event after the component mounts to ensure proper layout
    const resizeHandler = () => {
      window.dispatchEvent(new Event("resize"))
    }

    // Trigger resize after a short delay to ensure DOM is ready
    const timeoutId = setTimeout(resizeHandler, 100)

    return () => {
      clearTimeout(timeoutId)
    }
  }, [])

  return <EditorLayout />
}
