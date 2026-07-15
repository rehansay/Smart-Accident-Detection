import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

export default function LoginPage() {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')    // 'login' | 'register'
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handle = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'login') {
        await login(form.email, form.password)
      } else {
        await register(form.name, form.email, form.password)
      }
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  const googleLogin = () => {
    window.location.href = '/api/auth/google'
  }

  return (
    <div style={{
      minHeight: '100vh', background: '#070d16',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20,
      backgroundImage: 'radial-gradient(ellipse at 30% 30%, #0bbfca08 0%, transparent 60%), radial-gradient(ellipse at 70% 70%, #ff2d2d06 0%, transparent 60%)',
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Rajdhani:wght@400;600;700&display=swap');
        * { box-sizing:border-box; margin:0; padding:0; }
        body { background:#070d16; }
        .mono { font-family:'Share Tech Mono',monospace!important; }
        .raj  { font-family:'Rajdhani',sans-serif!important; }
        .auth-input {
          width:100%; background:#060d18; border:1px solid #0d2845;
          color:#c8dce8; padding:10px 14px; font-family:'Share Tech Mono',monospace;
          font-size:13px; border-radius:3px; outline:none; transition:border .2s;
        }
        .auth-input:focus { border-color:#0bbfca88; }
        .auth-input::placeholder { color:#3a5a72; }
        .auth-btn {
          width:100%; padding:12px; border:none; border-radius:3px; cursor:pointer;
          font-family:'Share Tech Mono',monospace; font-size:13px; letter-spacing:2px;
          text-transform:uppercase; transition:all .2s;
        }
        .auth-btn:hover { filter:brightness(1.2); transform:translateY(-1px); }
        .auth-btn:disabled { opacity:.4; cursor:not-allowed; transform:none; }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:.3} }
        @keyframes fadeUp { from{transform:translateY(20px);opacity:0} to{transform:translateY(0);opacity:1} }
      `}</style>

      <div style={{
        width: '100%', maxWidth: 420,
        background: '#0a1520', border: '1px solid #0bbfca22',
        borderRadius: 6, overflow: 'hidden',
        animation: 'fadeUp .4s ease',
        boxShadow: '0 20px 60px #000a',
      }}>
        {/* Header */}
        <div style={{
          padding: '20px 28px', borderBottom: '1px solid #0d2845',
          background: 'linear-gradient(135deg,#0d1824,#060e18)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <div style={{
              width: 8, height: 8, borderRadius: '50%',
              background: '#0bbfca', boxShadow: '0 0 8px #0bbfca',
              animation: 'blink 2s infinite',
            }} />
            <span className="mono" style={{ color: '#0bbfca', fontSize: 13, letterSpacing: 2 }}>
              AIOT SYSTEM ACCESS
            </span>
          </div>
          <h1 className="raj" style={{ color: '#c8dce8', fontSize: 22, fontWeight: 700 }}>
            {mode === 'login' ? 'Operator Login' : 'Register Account'}
          </h1>
          <p className="mono" style={{ color: '#3a5a72', fontSize: 10, marginTop: 4 }}>
            Smart City — Accident Detection Node 7
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handle} style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {mode === 'register' && (
            <div>
              <label className="mono" style={{ fontSize: 10, color: '#5bc8e8', letterSpacing: 1, display: 'block', marginBottom: 6 }}>
                FULL NAME
              </label>
              <input
                className="auth-input"
                type="text" placeholder="Enter your name"
                value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
          )}

          <div>
            <label className="mono" style={{ fontSize: 10, color: '#5bc8e8', letterSpacing: 1, display: 'block', marginBottom: 6 }}>
              EMAIL ADDRESS
            </label>
            <input
              className="auth-input"
              type="email" placeholder="operator@smartcity.gov"
              value={form.email}
              onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
              required
            />
          </div>

          <div>
            <label className="mono" style={{ fontSize: 10, color: '#5bc8e8', letterSpacing: 1, display: 'block', marginBottom: 6 }}>
              PASSWORD
            </label>
            <input
              className="auth-input"
              type="password" placeholder="••••••••"
              value={form.password}
              onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
              required minLength={6}
            />
          </div>

          {error && (
            <div className="mono" style={{
              background: '#ff2d2d18', border: '1px solid #ff2d2d44',
              color: '#ff6b6b', padding: '8px 12px', borderRadius: 3, fontSize: 11,
            }}>
              ⚠ {error}
            </div>
          )}

          <button
            type="submit"
            className="auth-btn"
            disabled={loading}
            style={{ background: '#0bbfca22', color: '#0bbfca', border: '1px solid #0bbfca66', marginTop: 4 }}
          >
            {loading ? '◌ AUTHENTICATING...' : mode === 'login' ? '▶ LOGIN' : '▶ REGISTER'}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '4px 0' }}>
            <div style={{ flex: 1, height: 1, background: '#0d2845' }} />
            <span className="mono" style={{ fontSize: 9, color: '#3a5a72' }}>OR</span>
            <div style={{ flex: 1, height: 1, background: '#0d2845' }} />
          </div>

          <button
            type="button"
            className="auth-btn"
            onClick={googleLogin}
            style={{ background: '#ffffff0d', color: '#c8dce8', border: '1px solid #2a3a4a' }}
          >
            🔵 CONTINUE WITH GOOGLE
          </button>

          <p className="mono" style={{ textAlign: 'center', fontSize: 10, color: '#3a5a72', marginTop: 4 }}>
            {mode === 'login' ? "Don't have access? " : 'Already registered? '}
            <button
              type="button"
              onClick={() => { setMode(m => m === 'login' ? 'register' : 'login'); setError('') }}
              style={{
                background: 'none', border: 'none', color: '#0bbfca',
                cursor: 'pointer', fontFamily: "'Share Tech Mono',monospace",
                fontSize: 10, textDecoration: 'underline',
              }}
            >
              {mode === 'login' ? 'Request Access' : 'Login Here'}
            </button>
          </p>
        </form>
      </div>
    </div>
  )
}
