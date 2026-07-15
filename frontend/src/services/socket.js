import { io } from 'socket.io-client'

// Fix: Use explicit localhost URL instead of '/' to avoid
// "Unsafe attempt to load URL from frame with URL chrome-error://chromewebdata" error
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000'

// Single shared socket instance
const socket = io(SOCKET_URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionAttempts: 5,
  transports: ['websocket', 'polling'],
})

export const connectSocket = () => {
  if (!socket.connected) socket.connect()
}

export const disconnectSocket = () => {
  if (socket.connected) socket.disconnect()
}

export default socket
