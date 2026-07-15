import { useState, useEffect, useCallback } from 'react'

export function useAlertBanner() {
  const [alertMsg, setAlertMsg] = useState(null)

  const showAlert = useCallback((msg, duration = 7000) => {
    setAlertMsg(msg)
    setTimeout(() => setAlertMsg(null), duration)
  }, [])

  return { alertMsg, showAlert }
}

export default function AlertBanner({ message }) {
  if (!message) return null
  return (
    <div className="alert-banner mono" style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
      background: 'linear-gradient(90deg,#8b000099,#ff2d2dee,#8b000099)',
      color: '#fff', textAlign: 'center', padding: '11px 20px',
      fontSize: 13, letterSpacing: 1.5, borderBottom: '2px solid #ff2d2d',
    }}>
      {message}
    </div>
  )
}
