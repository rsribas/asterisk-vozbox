import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

/** Anexa o JWT em todas as requisições autenticadas. */
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('vozbox_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

/** Em 401, limpa a sessão e redireciona para o login. */
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('vozbox_token')
      localStorage.removeItem('vozbox_user')
      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    }
    return Promise.reject(error)
  }
)

export { api }
