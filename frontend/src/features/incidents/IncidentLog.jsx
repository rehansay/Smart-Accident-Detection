import { SEV_COLOR } from '../../utils/theme'

function ConfRing({ conf, color }) {
  const r = 16, circ = 2 * Math.PI * r
  return (
    <svg width={38} height={38} style={{ flexShrink: 0 }}>
      <circle cx={19} cy={19} r={r} fill="none" stroke="#0d2845" strokeWidth={3} />
      <circle cx={19} cy={19} r={r} fill="none" stroke={color} strokeWidth={3}
        strokeDasharray={circ} strokeDashoffset={circ - (conf / 100) * circ}
        strokeLinecap="round" transform="rotate(-90 19 19)"
        style={{ transition: 'stroke-dashoffset .5s ease' }} />
      <text x={19} y={23} textAnchor="middle" fontSize={8}
        fill={color} fontFamily="'Share Tech Mono',monospace">{conf}%</text>
    </svg>
  )
}

function IncidentCard({ inc }) {
  const sc = SEV_COLOR[inc.severity] || SEV_COLOR.CLEAR
  const img = inc.image || inc.imageSnapshot

  return (
    <div className="incident-card" style={{
      background: sc.bg, border: `1px solid ${sc.border}44`,
      borderLeft: `3px solid ${sc.border}`, borderRadius: 3, overflow: 'hidden',
    }}>
      <div style={{ display: 'flex' }}>
        <div style={{ width: 88, flexShrink: 0, position: 'relative' }}>
          {img
            ? <img src={img.startsWith('data:') ? img : `data:image/jpeg;base64,${img}`}
                alt="capture" style={{ width: 88, height: 60, objectFit: 'cover', display: 'block' }} />
            : <div style={{ width: 88, height: 60, background: '#0d2845', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 20, opacity: 0.3 }}>📷</span>
              </div>
          }
          <div className="mono" style={{
            position: 'absolute', bottom: 3, left: 3, background: sc.border,
            color: '#000', fontSize: 7, padding: '1px 4px', fontWeight: 700, borderRadius: 1,
          }}>{inc.severity}</div>
        </div>

        <div style={{ flex: 1, padding: '6px 8px', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
            <span className="mono" style={{ fontSize: 10, color: sc.text, fontWeight: 700 }}>
              {inc.incidentId || inc.id || '—'}
            </span>
            <span className="mono" style={{ fontSize: 9, color: '#8aafc2' }}>
              {inc.time || new Date(inc.createdAt).toLocaleTimeString()}
            </span>
          </div>
          <div className="raj" style={{
            fontSize: 11, color: '#c8dce8', lineHeight: 1.3, marginBottom: 3,
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
            {inc.description}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: 9, color: '#8aafc2' }}>
              VEH: {inc.vehicleCount ?? inc.vehicle_count ?? 0}
            </span>
            <span className="mono" style={{ fontSize: 9, color: '#8aafc2' }}>
              {inc.roadCondition || inc.road_condition || '—'}
            </span>
          </div>
        </div>
        <div style={{ padding: '5px 5px 0 0' }}>
          <ConfRing conf={inc.confidence} color={sc.border} />
        </div>
      </div>

      <div style={{
        padding: '4px 8px', borderTop: `1px solid ${sc.border}22`,
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <span className="mono" style={{ fontSize: 9, color: '#5bc8e8' }}>
          📍 {inc.lat || inc.location?.lat}N {inc.lng || inc.location?.lng}E
        </span>
        <span className="mono" style={{ fontSize: 9, color: inc.accidentDetected || inc.accident ? sc.text : '#00e5a0' }}>
          {inc.action || inc.recommendedAction}
        </span>
      </div>
    </div>
  )
}

export default function IncidentLog({ incidents, onClear }) {
  const sevCount = s => incidents.filter(i => i.severity === s).length

  return (
    <div style={{
      background: '#0a1520', border: '1px solid #0bbfca22',
      borderRadius: 4, overflow: 'hidden',
      height: 'calc(100vh - 140px)', display: 'flex', flexDirection: 'column',
    }}>
      {/* Header */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid #0d2845', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="mono" style={{ fontSize: 11, color: '#0bbfca', letterSpacing: 2 }}>INCIDENT LOG</span>
        <span className="mono" style={{ fontSize: 9, color: '#3a5a72' }}>{incidents.length} RECORDS</span>
      </div>

      {/* Legend */}
      <div style={{ padding: '7px 14px', display: 'flex', gap: 10, borderBottom: '1px solid #0d2845', flexWrap: 'wrap' }}>
        {Object.entries(SEV_COLOR).map(([k, v]) => (
          <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: v.border }} />
            <span className="mono" style={{ fontSize: 9, color: '#6a8fa8' }}>{k} ({sevCount(k)})</span>
          </div>
        ))}
      </div>

      {/* Cards */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 10 }}>
        {incidents.length === 0 ? (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <div style={{ fontSize: 40, opacity: 0.1 }}>🛰</div>
            <span className="mono" style={{ color: '#2a4a62', fontSize: 11, letterSpacing: 2 }}>AWAITING SCAN DATA</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {incidents.map((inc, i) => (
              <IncidentCard key={inc.incidentId || inc._id || `incident-${i}`} inc={inc} />
            ))}
          </div>
        )}
      </div>

      {/* Clear */}
      {incidents.length > 0 && (
        <div style={{ padding: '8px 10px', borderTop: '1px solid #0d2845' }}>
          <button className="btn" onClick={onClear} style={{
            width: '100%', background: '#ff2d2d0d', color: '#ff6b6b', border: '1px solid #ff2d2d33',
          }}>✕ CLEAR ALL RECORDS</button>
        </div>
      )}
    </div>
  )
}
