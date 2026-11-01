<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import IconMoon from '@/components/icons/IconMoon.vue'
import IconSun from '@/components/icons/IconSun.vue'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const localError = ref<string | null>(null)

async function onSubmit() {
  localError.value = null

  if (!email.value.trim() || !password.value) {
    localError.value = 'Informe e-mail e senha'
    return
  }

  try {
    await auth.login(email.value.trim(), password.value)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboard'
    await router.replace(redirect)
  } catch (err) {
    localError.value = err instanceof Error ? err.message : 'Falha ao autenticar'
  }
}
</script>

<template>
  <div
    class="relative min-h-screen overflow-hidden bg-login-atmosphere dark:bg-login-atmosphere-dark"
  >
    <div class="login-pattern pointer-events-none absolute inset-0 opacity-40" />

    <div class="absolute right-4 top-4 z-10">
      <button
        class="btn-ghost inline-flex h-10 w-10 items-center justify-center border border-ink-200 bg-white/80 p-0 dark:border-ink-700 dark:bg-ink-900/80"
        type="button"
        :aria-label="ui.isDark ? 'Usar tema claro' : 'Usar tema escuro'"
        :title="ui.isDark ? 'Tema claro' : 'Tema escuro'"
        @click="ui.toggleTheme()"
      >
        <IconSun v-if="ui.isDark" />
        <IconMoon v-else />
      </button>
    </div>

    <div class="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <header class="mb-10 text-center">
        <p class="font-display text-5xl font-bold tracking-tight text-brand-800 dark:text-brand-200">
          VozBox
        </p>
        <p class="mt-3 text-base text-ink-600 dark:text-ink-300">
          Acesse o painel de telemarketing e acompanhe o CDR do Asterisk.
        </p>
      </header>

      <form
        class="rounded-xl border border-white/70 bg-white/90 p-8 shadow-panel backdrop-blur-sm dark:border-ink-700 dark:bg-ink-900/90 dark:shadow-panel-dark"
        @submit.prevent="onSubmit"
      >
        <div class="space-y-5">
          <div>
            <label class="label-field" for="email">E-mail</label>
            <input
              id="email"
              v-model="email"
              class="input-field"
              type="email"
              autocomplete="username"
              placeholder="operador@empresa.com"
              required
            />
          </div>

          <div>
            <label class="label-field" for="password">Senha</label>
            <input
              id="password"
              v-model="password"
              class="input-field"
              type="password"
              autocomplete="current-password"
              placeholder="••••••••"
              required
            />
          </div>
        </div>

        <p
          v-if="localError || auth.error"
          class="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300 dark:bg-red-950/50 dark:text-red-300"
          role="alert"
        >
          {{ localError || auth.error }}
        </p>

        <button class="btn-primary mt-6 w-full" type="submit" :disabled="auth.loading">
          {{ auth.loading ? 'Entrando...' : 'Entrar' }}
        </button>
      </form>
    </div>
  </div>
</template>
