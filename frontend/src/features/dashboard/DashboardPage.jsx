import { useState, useCallback } from 'react'
import Navbar from '../../components/Navbar'
import AlertBanner, { useAlertBanner } from '../../components/AlertBanner'
import StatsDashboard from '../dashboard/StatsDashboard'
import CameraPanel from '../camera/CameraPanel'
import IncidentMap from '../map/IncidentMap'
import IncidentLog from '../incidents/IncidentLog'
import { useIncidents } from '../../hooks/useIncidents'

export default function DashboardPage() {
  const { incidents, stats, addIncident, clearAll } = useIncidents()
  const { alertMsg, showAlert } = useAlertBanner()
  const [camOn, setCamOn] = useState(false)

  const handleNewIncident = useCallback((inc) => {
    addIncident(inc)
  }, [addIncident])

  const handleAlert = useCallback((msg) => {
    showAlert(msg)
  }, [showAlert])

  return (
    <div style={{ minHeight: '100vh', background: '#070d16', color: '#c8dce8' }}>
      {/* Global scanlines */}
      <div style={{
        pointerEvents: 'none', position: 'fixed', inset: 0, zIndex: 999,
        background: 'repeating-linear-gradient(0deg,transparent,transparent 2px,#00000010 2px,#00000010 4px)',
      }} />

      <AlertBanner message={alertMsg} />
      <Navbar camOn={camOn} />

      <div style={{ maxWidth: 1440, margin: '0 auto', padding: '16px 20px' }}>
        <StatsDashboard stats={stats} />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: 14 }}>
          {/* Left: Camera + Map */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <CameraPanel
              onNewIncident={handleNewIncident}
              onAlert={handleAlert}
              onCamChange={setCamOn}
            />
            <IncidentMap incidents={incidents} />
          </div>

          {/* Right: Incident log */}
          <IncidentLog incidents={incidents} onClear={clearAll} />
        </div>

        {/* Footer */}
        <div style={{ marginTop: 14, padding: '8px 0', borderTop: '1px solid #0d2845', display: 'flex', justifyContent: 'space-between' }}>
          <span className="mono" style={{ fontSize: 9, color: '#2a4a62' }}>
            AIoT SMART ACCIDENT DETECTION — MOHD AZAM — E23CSEU0990
          </span>
          <span className="mono" style={{ fontSize: 9, color: '#2a4a62' }}>
            CSET-431 | BENNETT UNIVERSITY | 2024–25
          </span>
        </div>
      </div>
    </div>
  )
}
