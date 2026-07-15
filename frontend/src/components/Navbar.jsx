import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { incidentAPI } from '../services/api'

function LiveClock() {
  const [t, setT] = useState(new Date())
  useEffect(() => {
    const iv = setInterval(() => setT(new Date()), 1000)
    return () => clearInterval(iv)
  }, [])
  return (
    <span className="mono" style={{ fontSize: 10, color: '#5bc8e8', letterSpacing: 1 }}>
      {t.toLocaleDateString()} &nbsp; {t.toLocaleTimeString()}
    </span>
  )
}

function MLStatusDot() {
  // Polls /api/incidents/ml-health every 15s to show YOLOv8 status
  const [status, setStatus] = useState({ ok: null, model_ready: null, message: '' })

  useEffect(() => {
    const check = async () => {
      try {
        const res = await incidentAPI.mlHealth()
        setStatus(res.data.ml || { ok: false, model_ready: false, message: 'No response' })
      } catch {
        setStatus({ ok: false, model_ready: false, message: 'ML service offline' })
      }
    }
    check()
    const iv = setInterval(check, 15_000)
    return () => clearInterval(iv)
  }, [])

  if (status.ok === null) return null   // loading

  const color   = status.model_ready ? '#00e5a0' : status.ok ? '#ffb347' : '#ff6b6b'
  const label   = status.model_ready ? 'YOLO READY' : status.ok ? 'NO MODEL' : 'ML OFFLINE'
  const glow    = status.model_ready ? '0 0 8px #00e5a0' : 'none'

  return (
    <div title={status.message} style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'help' }}>
      <div style={{
        width: 6, height: 6, borderRadius: '50%',
        background: color, boxShadow: glow,
        animation: status.model_ready ? 'blink 3s infinite' : 'none',
      }} />
      <span className="mono" style={{ fontSize: 9, color, letterSpacing: 1 }}>{label}</span>
    </div>
  )
}

export default function Navbar({ camOn }) {
  const { user, logout } = useAuth()

  return (
    <div style={{
      background: '#0a1520', borderBottom: '1px solid #0bbfca2a',
      padding: '0 24px', height: 54,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      position: 'sticky', top: 0, zIndex: 100,
      boxShadow: '0 2px 20px #000a',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{
          width: 9, height: 9, borderRadius: '50%',
          background: camOn ? '#0bbfca' : '#3a5a72',
          boxShadow: camOn ? '0 0 10px #0bbfca' : 'none',
          animation: camOn ? 'blink 2s infinite' : 'none',
        }} />
        <span className="mono" style={{ color: '#0bbfca', fontSize: 14, letterSpacing: 2 }}>
          AIoT ACCIDENT DETECTION
        </span>
        <span className="mono" style={{
          background: '#0bbfca18', color: '#0bbfca77',
          padding: '1px 7px', fontSize: 9, borderRadius: 2, border: '1px solid #0bbfca33',
        }}>v3.0</span>
      </div>

      <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
        <LiveClock />
        <span className="mono" style={{ fontSize: 10, color: '#8aafc2' }}>NODE-7 · DELHI</span>

        {/* YOLOv8 ML Status */}
        <MLStatusDot />

        <span className="mono" style={{
          fontSize: 10, color: camOn ? '#00e5a0' : '#ff6b6b',
          textShadow: camOn ? '0 0 8px #00e5a0' : 'none',
        }}>
          {camOn ? '● LIVE' : '○ OFFLINE'}
        </span>

        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="mono" style={{ fontSize: 10, color: '#6a8fa8' }}>{user.name}</span>
            <button onClick={logout} style={{
              background: 'none', border: '1px solid #2a3a4a', color: '#8aafc2',
              fontFamily: "'Share Tech Mono',monospace", fontSize: 9, padding: '3px 8px',
              borderRadius: 2, cursor: 'pointer', letterSpacing: 1, transition: 'all .2s',
            }}
              onMouseEnter={e => e.currentTarget.style.borderColor = '#ff6b6b'}
              onMouseLeave={e => e.currentTarget.style.borderColor = '#2a3a4a'}
            >LOGOUT</button>
          </div>
        )}
      </div>
    </div>
  )
}
