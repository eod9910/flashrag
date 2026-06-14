import { create } from "zustand"

interface SocketState {
  isConnected: boolean
  connect: () => void
  disconnect: () => void
}

export const useSocketStore = create<SocketState>((set) => ({
  isConnected: false,
  connect: () => {
    // In a real app, this would connect to a Socket.io server
    console.log("Connecting to socket server...")

    // Simulate connection delay
    setTimeout(() => {
      console.log("Connected to socket server")
      set({ isConnected: true })
    }, 1000)
  },
  disconnect: () => {
    // In a real app, this would disconnect from the Socket.io server
    console.log("Disconnecting from socket server...")
    set({ isConnected: false })
  },
}))
