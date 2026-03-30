import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
})

// Re-attach token on every request in case it was set after creation
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('easyph_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('easyph_token')
      if (window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') {
        window.location.href = '/admin/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
