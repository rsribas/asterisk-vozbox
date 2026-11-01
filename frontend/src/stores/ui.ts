import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

export type ThemeMode = 'light' | 'dark'

const THEME_KEY = 'vozbox_theme'
const SIDEBAR_KEY = 'vozbox_sidebar_collapsed'

function readTheme(): ThemeMode {
  const stored = localStorage.getItem(THEME_KEY)
  if (stored === 'dark' || stored === 'light') return stored
  return 'light'
}

function applyThemeClass(theme: ThemeMode) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

/**
 * Preferências de UI: tema claro/escuro e sidebar recolhida.
 */
export const useUiStore = defineStore('ui', () => {
  const theme = ref<ThemeMode>(readTheme())
  const sidebarCollapsed = ref(localStorage.getItem(SIDEBAR_KEY) === '1')

  const isDark = computed(() => theme.value === 'dark')

  applyThemeClass(theme.value)

  watch(theme, (value) => {
    localStorage.setItem(THEME_KEY, value)
    applyThemeClass(value)
  })

  watch(sidebarCollapsed, (value) => {
    localStorage.setItem(SIDEBAR_KEY, value ? '1' : '0')
  })

  function setTheme(next: ThemeMode) {
    theme.value = next
  }

  function toggleTheme() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
  }

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  function setSidebarCollapsed(value: boolean) {
    sidebarCollapsed.value = value
  }

  return {
    theme,
    isDark,
    sidebarCollapsed,
    setTheme,
    toggleTheme,
    toggleSidebar,
    setSidebarCollapsed,
  }
})
