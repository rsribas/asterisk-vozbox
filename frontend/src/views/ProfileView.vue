<script setup lang="ts">
import { reactive, ref } from 'vue'
import { api } from '@/services/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

const saving = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)

const form = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

function resetForm() {
  form.currentPassword = ''
  form.newPassword = ''
  form.confirmPassword = ''
}

async function onSubmit() {
  error.value = null
  success.value = null

  if (!form.currentPassword || !form.newPassword || !form.confirmPassword) {
    error.value = 'Preencha todos os campos'
    return
  }

  if (form.newPassword.length < 6) {
    error.value = 'A nova senha deve ter no mínimo 6 caracteres'
    return
  }

  if (form.newPassword !== form.confirmPassword) {
    error.value = 'A confirmação não confere com a nova senha'
    return
  }

  if (form.currentPassword === form.newPassword) {
    error.value = 'A nova senha deve ser diferente da senha atual'
    return
  }

  saving.value = true
  try {
    await api.put<{ message: string }>('/auth/password', {
      currentPassword: form.currentPassword,
      newPassword: form.newPassword,
    })
    success.value = 'Senha alterada com sucesso'
    resetForm()
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Não foi possível alterar a senha'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-xl space-y-6">
    <section class="panel p-5">
      <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">Meu perfil</h2>
      <dl class="mt-4 space-y-3 text-sm">
        <div>
          <dt class="text-ink-500">Nome</dt>
          <dd class="font-medium text-ink-900 dark:text-ink-50">{{ auth.user?.name || '—' }}</dd>
        </div>
        <div>
          <dt class="text-ink-500">E-mail</dt>
          <dd class="font-medium text-ink-900 dark:text-ink-50">{{ auth.user?.email || '—' }}</dd>
        </div>
        <div>
          <dt class="text-ink-500">Perfil</dt>
          <dd class="font-medium capitalize text-ink-900 dark:text-ink-50">
            {{ auth.user?.role || '—' }}
          </dd>
        </div>
      </dl>
    </section>

    <form class="panel space-y-4 p-5" @submit.prevent="onSubmit">
      <div>
        <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">Alterar senha</h2>
        <p class="mt-1 text-sm text-ink-500">
          Informe a senha atual e escolha uma nova (mínimo 6 caracteres).
        </p>
      </div>

      <div>
        <label class="label-field" for="currentPassword">Senha atual</label>
        <input
          id="currentPassword"
          v-model="form.currentPassword"
          class="input-field"
          type="password"
          autocomplete="current-password"
          required
        />
      </div>
      <div>
        <label class="label-field" for="newPassword">Nova senha</label>
        <input
          id="newPassword"
          v-model="form.newPassword"
          class="input-field"
          type="password"
          autocomplete="new-password"
          minlength="6"
          required
        />
      </div>
      <div>
        <label class="label-field" for="confirmPassword">Confirmar nova senha</label>
        <input
          id="confirmPassword"
          v-model="form.confirmPassword"
          class="input-field"
          type="password"
          autocomplete="new-password"
          minlength="6"
          required
        />
      </div>

      <p
        v-if="error"
        class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
        role="alert"
      >
        {{ error }}
      </p>
      <p
        v-if="success"
        class="rounded-md bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-950/40 dark:text-brand-200"
        role="status"
      >
        {{ success }}
      </p>

      <button class="btn-primary" type="submit" :disabled="saving">
        {{ saving ? 'Salvando...' : 'Salvar nova senha' }}
      </button>
    </form>
  </div>
</template>
