import { useEffect, useRef } from 'react'
import { SEV_COLOR } from '../../utils/theme'

// Leaflet is loaded via CDN in index.html
// We use it imperatively to avoid SSR issues

const SEV_ICON_COLOR = {
  HIGH:   '#ff2d2d',
  MEDIUM: '#ff8c00',
  LOW:    '#f5a623',
  CLEAR:  '#00e5a0',
}

function createMarkerIcon(severity) {
  const color = SEV_ICON_COLOR[severity] || '#0bbfca'
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="32" viewBox="0 0 24 32">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 9 12 20 12 20S24 21 24 12C24 5.37 18.63 0 12 0z"
        fill="${color}" fill-opacity="0.9"/>
      <circle cx="12" cy="12" r="5" fill="white" fill-opacity="0.8"/>
    </svg>
  `
  return window.L.divIcon({
    html: svg,
    iconSize: [24, 32],
    iconAnchor: [12, 32],
    popupAnchor: [0, -32],
    className: '',
  })
}

export default function IncidentMap({ incidents }) {
  const mapRef      = useRef(null)
  const leafletRef  = useRef(null)
  const markersRef  = useRef([])

  // Initialize map once
  useEffect(() => {
    if (leafletRef.current || !mapRef.current || !window.L) return
    const map = window.L.map(mapRef.current, {
      center: [28.65, 77.22],
      zoom: 11,
      zoomControl: true,
    })
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      className: 'dark-tiles',
    }).addTo(map)
    leafletRef.current = map

    // Dark filter via CSS
    const style = document.createElement('style')
    style.textContent = `.dark-tiles { filter: invert(100%) hue-rotate(180deg) brightness(0.8) contrast(0.9); }`
    document.head.appendChild(style)

    return () => { map.remove(); leafletRef.current = null }
  }, [])

  // Update markers when incidents change
  useEffect(() => {
    const map = leafletRef.current
    if (!map || !window.L) return

    // Remove old markers
    markersRef.current.forEach(m => map.removeLayer(m))
    markersRef.current = []

    incidents.slice(0, 30).forEach(inc => {
      const lat = parseFloat(inc.lat || inc.location?.lat)
      const lng = parseFloat(inc.lng || inc.location?.lng)
      if (isNaN(lat) || isNaN(lng)) return

      const sc   = SEV_COLOR[inc.severity] || SEV_COLOR.CLEAR
      const icon = createMarkerIcon(inc.severity)

      const marker = window.L.marker([lat, lng], { icon })
        .addTo(map)
        .bindPopup(`
          <div style="font-family:'Share Tech Mono',monospace;font-size:11px;min-width:180px">
            <b style="color:${sc.border}">${inc.incidentId || inc.id || 'INC'}</b><br/>
            <span>${inc.description || '—'}</span><br/>
            <span style="color:#888">Confidence: ${inc.confidence}%</span><br/>
            <span style="color:#888">${new Date(inc.createdAt || Date.now()).toLocaleString()}</span>
          </div>
        `, { maxWidth: 250 })

      markersRef.current.push(marker)
    })
  }, [incidents])

  return (
    <div style={{ background: '#0a1520', border: '1px solid #0bbfca22', borderRadius: 4, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', borderBottom: '1px solid #0d2845' }}>
        <span className="mono" style={{ fontSize: 11, color: '#0bbfca', letterSpacing: 2 }}>
          INCIDENT MAP — ZONE 7 / SMART CITY GRID
        </span>
      </div>

      {/* Leaflet map container */}
      <div ref={mapRef} style={{ height: 220, background: '#040a12' }} />

      {/* Legend */}
      <div style={{ padding: '6px 14px', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {Object.entries(SEV_COLOR).map(([k, v]) => (
          <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: v.border }} />
            <span className="mono" style={{ fontSize: 9, color: '#3a5a72' }}>
              {k} ({incidents.filter(i => i.severity === k).length})
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
