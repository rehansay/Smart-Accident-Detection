import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#070d16', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontFamily: "'Share Tech Mono',monospace", color: '#0bbfca', fontSize: 13, letterSpacing: 2 }}>
          ◌ LOADING...
        </span>
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  return children
}
