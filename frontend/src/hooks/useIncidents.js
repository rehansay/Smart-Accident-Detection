import { useState, useEffect, useCallback } from 'react'
import { incidentAPI } from '../services/api'
import socket from '../services/socket'

const EMPTY_STATS = { total: 0, high: 0, medium: 0, low: 0, clear: 0, avgConfidence: 0 }

export function useIncidents() {
  const [incidents, setIncidents] = useState([])
  const [stats, setStats] = useState(EMPTY_STATS)
  const [loading, setLoading] = useState(false)

  // Load initial data
  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      const [incRes, statRes] = await Promise.all([
        incidentAPI.getAll({ limit: 50 }),
        incidentAPI.getStats(),
      ])
      setIncidents(incRes.data.incidents)
      setStats(statRes.data.stats)
    } catch (e) {
      console.error('[useIncidents] fetch error', e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchAll() }, [fetchAll])

  // Socket: listen for new incidents from server
  useEffect(() => {
    const onNew = ({ incident }) => {
      // Strip imageSnapshot from socket payload — it's too large and causes ERR_INVALID_URL
      const safeIncident = { ...incident }
      delete safeIncident.imageSnapshot
      delete safeIncident.image

      setIncidents(prev => {
        // Fix duplicate keys warning: skip if this id already exists
        const exists = prev.some(i => i._id && i._id === safeIncident._id)
        if (exists) return prev
        return [safeIncident, ...prev].slice(0, 50)
      })
      setStats(prev => {
        const next = { ...prev, total: prev.total + 1 }
        const sev = incident.severity
        if (sev === 'HIGH')   next.high   = (prev.high   || 0) + 1
        if (sev === 'MEDIUM') next.medium = (prev.medium || 0) + 1
        if (sev === 'LOW')    next.low    = (prev.low    || 0) + 1
        if (sev === 'CLEAR')  next.clear  = (prev.clear  || 0) + 1
        next.avgConfidence = prev.total === 0
          ? incident.confidence
          : Math.round(((prev.avgConfidence * prev.total) + incident.confidence) / next.total)
        return next
      })
    }

    const onClear = () => {
      setIncidents([])
      setStats(EMPTY_STATS)
    }

    socket.on('new-incident', onNew)
    socket.on('incidents-cleared', onClear)
    return () => {
      socket.off('new-incident', onNew)
      socket.off('incidents-cleared', onClear)
    }
  }, [])

  // Add incident locally (optimistic, keeps full image for display)
  const addIncident = useCallback((incident) => {
    setIncidents(prev => {
      // Fix duplicate keys: skip if id already exists (socket may also add it)
      const exists = prev.some(i => i._id && i._id === incident._id)
      if (exists) return prev
      return [incident, ...prev].slice(0, 50)
    })
    setStats(prev => {
      const next = { ...prev, total: prev.total + 1 }
      const sev = incident.severity?.toLowerCase()
      if (sev && sev !== 'clear') next[sev] = (prev[sev] || 0) + 1
      if (sev === 'clear') next.clear = (prev.clear || 0) + 1
      next.avgConfidence = prev.total === 0
        ? incident.confidence
        : Math.round(((prev.avgConfidence * prev.total) + incident.confidence) / next.total)
      return next
    })
  }, [])

  const clearAll = useCallback(async () => {
    await incidentAPI.clearAll()
    setIncidents([])
    setStats(EMPTY_STATS)
  }, [])

  return { incidents, stats, loading, addIncident, clearAll, refresh: fetchAll }
}
