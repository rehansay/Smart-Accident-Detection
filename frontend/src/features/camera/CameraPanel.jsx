import { useState, useRef, useEffect, useCallback } from 'react'
import { incidentAPI } from '../../services/api'
import { SEV_COLOR } from '../../utils/theme'
import axios from 'axios'

// ── Stop alarm helper — calls Python API directly ─────────────────────────
const stopAlarmOnServer = () => {
  axios.post('http://localhost:8000/alarm/stop').catch(() => {})
}

// ── Confidence Ring SVG ────────────────────────────────────────────────────
function ConfRing({ conf, color }) {
  const r = 18, circ = 2 * Math.PI * r
  const offset = circ - (conf / 100) * circ
  return (
    <svg width={44} height={44} style={{ flexShrink: 0 }}>
      <circle cx={22} cy={22} r={r} fill="none" stroke="#0d2845" strokeWidth={3} />
      <circle cx={22} cy={22} r={r} fill="none" stroke={color} strokeWidth={3}
        strokeDasharray={circ} strokeDashoffset={offset}
        strokeLinecap="round" transform="rotate(-90 22 22)"
        style={{ transition: 'stroke-dashoffset .6s ease' }} />
      <text x={22} y={26} textAnchor="middle" fontSize={9}
        fill={color} fontFamily="'Share Tech Mono',monospace">{conf}%</text>
    </svg>
  )
}

export default function CameraPanel({ onNewIncident, onAlert, onCamChange }) {
  const videoRef  = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const autoRef   = useRef(false)

  const [camOn,     setCamOnState] = useState(false)
  const [scanning,  setScanning]   = useState(false)
  const [autoScan,  setAutoScan]   = useState(false)
  const [latest,    setLatest]     = useState(null)
  const [pulse,     setPulse]      = useState(false)
  const [countdown, setCountdown]  = useState(null)

  // Track whether alarm is currently active so we know when to stop it
  const alarmActiveRef = useRef(false)

  const setCamOn = (v) => { setCamOnState(v); onCamChange?.(v) }

  // ── Camera ────────────────────────────────────────────────────────────────
  const startCam = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false })
      streamRef.current = s
      if (videoRef.current) { videoRef.current.srcObject = s; videoRef.current.play() }
      setCamOn(true)
    } catch { alert('Camera access denied or unavailable.') }
  }

  const stopCam = () => {
    streamRef.current?.getTracks().forEach(t => t.stop())
    setCamOn(false)
    setAutoScan(false)
    autoRef.current = false
    setCountdown(null)

    // ── STOP ALARM when camera is turned off ──────────────────────────────
    if (alarmActiveRef.current) {
      stopAlarmOnServer()
      alarmActiveRef.current = false
    }

    // Clear result so alarm bar disappears too
    setLatest(null)
    setPulse(false)
  }

  // ── Capture ───────────────────────────────────────────────────────────────
  const captureFrame = useCallback(() => {
    const v = videoRef.current, c = canvasRef.current
    if (!v || !c) return null
    c.width = v.videoWidth || 640; c.height = v.videoHeight || 360
    c.getContext('2d').drawImage(v, 0, 0)
    return { b64: c.toDataURL('image/jpeg', 0.85).split(',')[1], snapshot: c.toDataURL('image/jpeg', 0.8) }
  }, [])

  // ── Scan ──────────────────────────────────────────────────────────────────
  const doScan = useCallback(async () => {
    if (scanning || !camOn) return
    const frame = captureFrame()
    if (!frame) return
    setScanning(true)
    try {
      const pos = await new Promise(res =>
        navigator.geolocation.getCurrentPosition(
          p => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
          () => res({ lat: (28.4 + Math.random() * 0.5).toFixed(5), lng: (77.0 + Math.random() * 0.5).toFixed(5) }),
          { timeout: 2000 }
        )
      )

      const res = await incidentAPI.scan(frame.b64, pos.lat, pos.lng)
      const { incident, mlResult } = res.data

      const localInc = {
        ...incident,
        image: frame.snapshot,
        severity: mlResult.severity,
        confidence: mlResult.confidence,
        description: mlResult.description,
        vehicleCount: mlResult.vehicle_count,
        roadCondition: mlResult.road_condition,
        action: mlResult.recommended_action,
        accident: mlResult.accident_detected,
        lat: pos.lat, lng: pos.lng,
        time: new Date().toLocaleTimeString(),
      }

      setLatest(localInc)
      onNewIncident?.(localInc)

      if (mlResult.accident_detected) {
        // Accident detected — mark alarm as active
        alarmActiveRef.current = true
        setPulse(true)
        setTimeout(() => setPulse(false), 4000)
        onAlert?.(`⚠ ${mlResult.severity} ALERT — ${mlResult.description}`)
      } else {
        // CLEAR result — stop alarm if it was playing
        if (alarmActiveRef.current) {
          stopAlarmOnServer()
          alarmActiveRef.current = false
        }
      }

    } catch (e) {
      console.error('[Camera] Scan error:', e)
      alert('Scan error: ' + (e.response?.data?.message || e.message))
    } finally {
      setScanning(false)
    }
  }, [scanning, camOn, captureFrame, onNewIncident, onAlert])

  // ── Auto scan ─────────────────────────────────────────────────────────────
  useEffect(() => { autoRef.current = autoScan }, [autoScan])

  useEffect(() => {
    if (!autoScan) { setCountdown(null); return }
    let secs = 3; setCountdown(secs)
    const tick = setInterval(() => { secs = secs <= 1 ? 3 : secs - 1; setCountdown(secs) }, 1000)
    const iv   = setInterval(() => { if (autoRef.current && !scanning) doScan() }, 3000)
    return () => { clearInterval(iv); clearInterval(tick) }
  }, [autoScan, doScan])

  // ── Dismiss / clear result manually ──────────────────────────────────────
  const dismissResult = () => {
    if (alarmActiveRef.current) {
      stopAlarmOnServer()
      alarmActiveRef.current = false
    }
    setLatest(null)
    setPulse(false)
  }

  const sc = latest ? SEV_COLOR[latest.severity] : SEV_COLOR.CLEAR

  return (
    <div style={{
      background: '#0a1520', border: '1px solid #0bbfca22', borderRadius: 4, overflow: 'hidden',
      boxShadow: pulse ? '0 0 30px #ff2d2d44' : 'none', transition: 'box-shadow .5s',
    }}>
      {/* Header */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid #0d2845', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="mono" style={{ fontSize: 11, color: '#0bbfca', letterSpacing: 2 }}>CAMERA FEED — CAM-07</span>
          {autoScan && countdown !== null && (
            <span className="mono" style={{ fontSize: 10, color: '#ffb347' }}>NEXT: {countdown}s</span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {camOn && (
            <>
              <button className="btn" onClick={doScan} disabled={scanning}
                style={{ background: '#0bbfca1a', color: '#0bbfca', border: '1px solid #0bbfca66' }}>
                {scanning
                  ? <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <svg width={12} height={12} viewBox="0 0 24 24" style={{ animation: 'rotate 1s linear infinite' }}>
                        <circle cx={12} cy={12} r={10} fill="none" stroke="#0bbfca" strokeWidth={3} strokeDasharray="60 20" />
                      </svg>
                      SCANNING...
                    </span>
                  : '⬡ SCAN NOW'
                }
              </button>
              <button className="btn" onClick={() => setAutoScan(p => !p)}
                style={{ background: autoScan ? '#00e5a01a' : '#0d2845', color: autoScan ? '#00e5a0' : '#8aafc2', border: `1px solid ${autoScan ? '#00e5a088' : '#1e3a50'}` }}>
                {autoScan ? '◉ AUTO ON' : '○ AUTO'}
              </button>
            </>
          )}
          <button className="btn" onClick={camOn ? stopCam : startCam}
            style={{ background: camOn ? '#ff2d2d18' : '#0bbfca1a', color: camOn ? '#ff6b6b' : '#0bbfca', border: `1px solid ${camOn ? '#ff2d2d66' : '#0bbfca66'}` }}>
            {camOn ? '⏹ STOP' : '▶ START CAM'}
          </button>
        </div>
      </div>

      {/* Video */}
      <div style={{ position: 'relative', background: '#040a12', aspectRatio: '16/9' }}>
        <video ref={videoRef} muted playsInline
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: camOn ? 'block' : 'none' }} />
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {!camOn && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, background: 'radial-gradient(ellipse at center,#0d1824,#040a12)' }}>
            <div style={{ fontSize: 52, opacity: 0.12 }}>📷</div>
            <span className="mono" style={{ color: '#3a5a72', fontSize: 13, letterSpacing: 2 }}>CAMERA OFFLINE</span>
            <span className="mono" style={{ color: '#2a3a4a', fontSize: 11 }}>Click START CAM to enable feed</span>
          </div>
        )}

        {camOn && (
          <div className="scan-overlay">
            <div className="corner tl" /><div className="corner tr" />
            <div className="corner bl" /><div className="corner br" />
            <div className="mono" style={{ position: 'absolute', top: 14, left: 24, color: '#0bbfca88', fontSize: 10, letterSpacing: 1 }}>1280×720 · H.264 · 30FPS</div>
            <div className="mono" style={{ position: 'absolute', bottom: 14, left: 16, color: '#0bbfca55', fontSize: 9 }}>GPS: ACQUIRING...</div>
            {scanning && (
              <div style={{ position: 'absolute', inset: 0, background: '#0bbfca06', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="mono" style={{ color: '#0bbfca', fontSize: 14, letterSpacing: 4, animation: 'blink .7s infinite', textShadow: '0 0 20px #0bbfca' }}>
                  ⬡ AI ANALYZING...
                </div>
              </div>
            )}
            {pulse && (
              <div style={{ position: 'absolute', inset: 0, border: '3px solid #ff2d2d', animation: 'pulseRed .9s ease 4', pointerEvents: 'none' }} />
            )}
          </div>
        )}
      </div>

      {/* Latest result bar — with ✕ dismiss button to stop alarm */}
      {latest && (
        <div style={{ padding: '10px 14px', background: '#060e18', borderTop: `2px solid ${sc.border}`, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="mono" style={{ background: sc.bg, border: `1px solid ${sc.border}`, color: sc.text, padding: '2px 8px', borderRadius: 2, fontSize: 10, fontWeight: 700 }}>
            {latest.severity}
          </span>
          <span className="raj" style={{ fontSize: 13, color: '#c8dce8', flex: 1, lineHeight: 1.3 }}>{latest.description}</span>
          <ConfRing conf={latest.confidence} color={sc.border} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-end' }}>
            <span className="mono" style={{ fontSize: 9, color: '#8aafc2' }}>{latest.vehicleCount} vehicles · {latest.roadCondition}</span>
            <span className="mono" style={{ fontSize: 9, color: '#5bc8e8' }}>{latest.action}</span>
          </div>

          {/* ── DISMISS / STOP ALARM button — only shown when accident active ── */}
          {latest.accident && (
            <button
              onClick={dismissResult}
              title="Stop alarm and dismiss"
              style={{
                background: '#ff2d2d22', border: '1px solid #ff2d2d88',
                color: '#ff6b6b', borderRadius: 3, padding: '4px 10px',
                cursor: 'pointer', fontSize: 11, fontFamily: 'monospace',
                letterSpacing: 1, flexShrink: 0,
              }}>
              🔇 STOP ALARM
            </button>
          )}
        </div>
      )}
    </div>
  )
}