import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '@/services/api'

export interface AuthUser {
  id: number
  name: string
  email: string
  role: 'admin' | 'operador'
}

interface AuthResponse {
  token: string
  user: AuthUser
}

const TOKEN_KEY = 'vozbox_token'
const USER_KEY = 'vozbox_user'

function readStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

/**
 * Store de autenticação — guarda token JWT e dados do operador.
 */
export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY))
  const user = ref<AuthUser | null>(readStoredUser())
  const loading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => Boolean(token.value))
  const isAdmin = computed(() => user.value?.role === 'admin')

  function persistSession(nextToken: string, nextUser: AuthUser) {
    token.value = nextToken
    user.value = nextUser
    localStorage.setItem(TOKEN_KEY, nextToken)
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
  }

  function clearSession() {
    token.value = null
    user.value = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  }

  async function login(email: string, password: string) {
    loading.value = true
    error.value = null

    try {
      const { data } = await api.post<AuthResponse>('/auth/login', { email, password })
      persistSession(data.token, data.user)
      return data.user
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Falha ao autenticar'
      error.value = message
      throw new Error(message)
    } finally {
      loading.value = false
    }
  }

  async function fetchMe() {
    if (!token.value) return null
    const { data } = await api.get<AuthUser>('/auth/me')
    user.value = data
    localStorage.setItem(USER_KEY, JSON.stringify(data))
    return data
  }

  function logout() {
    clearSession()
  }

  return {
    token,
    user,
    loading,
    error,
    isAuthenticated,
    isAdmin,
    login,
    logout,
    fetchMe,
  }
})
