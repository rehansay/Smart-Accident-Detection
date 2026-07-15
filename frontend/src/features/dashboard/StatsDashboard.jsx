import { useEffect, useState } from 'react'

const CARDS = [
  { key: 'total',         label: 'TOTAL SCANS',    accent: '#0bbfca' },
  { key: 'high',          label: 'HIGH ALERTS',    accent: '#ff2d2d' },
  { key: 'medium',        label: 'MED ALERTS',     accent: '#ff8c00' },
  { key: 'low',           label: 'LOW ALERTS',     accent: '#f5a623' },
  { key: 'clear',         label: 'CLEAR FRAMES',   accent: '#00e5a0' },
  { key: 'avgConfidence', label: 'AVG CONFIDENCE', accent: '#5bc8e8', suffix: '%' },
]

// Animated counter
function Counter({ value, suffix = '' }) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    const target = Number(value) || 0
    if (display === target) return
    const step = target > display ? 1 : -1
    const diff = Math.abs(target - display)
    const delay = diff > 10 ? 20 : 80
    const t = setTimeout(() => setDisplay(p => p + step), delay)
    return () => clearTimeout(t)
  }, [value, display])
  return <>{display}{suffix}</>
}

export default function StatsDashboard({ stats }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 10, marginBottom: 18 }}>
      {CARDS.map(c => (
        <div key={c.key} style={{
          background: '#0a1520', border: `1px solid ${c.accent}22`,
          borderTop: `2px solid ${c.accent}`, padding: '12px 14px', borderRadius: 4,
          transition: 'transform .2s', cursor: 'default',
        }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
          <div className="mono" style={{ fontSize: 9, color: '#6a8fa8', marginBottom: 5, letterSpacing: 1 }}>
            {c.label}
          </div>
          <div className="raj" style={{ fontSize: 28, fontWeight: 700, color: c.accent, lineHeight: 1 }}>
            <Counter value={stats[c.key] ?? 0} suffix={c.suffix || ''} />
          </div>
        </div>
      ))}
    </div>
  )
}
