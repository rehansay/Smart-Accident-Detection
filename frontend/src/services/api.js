import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

// ── Auth ───────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login:    (data) => api.post('/auth/login', data),
  getMe:    ()     => api.get('/auth/me'),
}

// ── Incidents ──────────────────────────────────────────────────────────
export const incidentAPI = {
  scan:     (imageBase64, lat, lng) => api.post('/incidents', { imageBase64, lat, lng }),
  getAll:   (params)                => api.get('/incidents', { params }),
  getStats: ()                      => api.get('/incidents/stats'),
  mlHealth: ()                      => api.get('/incidents/ml-health'),   // ← YOLOv8 status
  delete:   (id)                    => api.delete(`/incidents/${id}`),
  clearAll: ()                      => api.delete('/incidents/clear'),
}

export default api
