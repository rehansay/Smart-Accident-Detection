import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

export default function GoogleAuthPage() {
  const [params] = useSearchParams()
  const { handleGoogleToken } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    const token = params.get('token')
    if (token) {
      handleGoogleToken(token)
      navigate('/dashboard', { replace: true })
    } else {
      navigate('/login', { replace: true })
    }
  }, [params, handleGoogleToken, navigate])

  return (
    <div style={{
      minHeight: '100vh', background: '#070d16',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <span style={{ fontFamily: "'Share Tech Mono',monospace", color: '#0bbfca', fontSize: 14, letterSpacing: 2 }}>
        ◌ AUTHENTICATING...
      </span>
    </div>
  )
}
