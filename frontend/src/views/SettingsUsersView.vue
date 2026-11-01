<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import {
  createUser,
  deleteUser,
  fetchUsers,
  updateUser,
  type ManagedUser,
  type UserRole,
} from '@/services/userService'

const auth = useAuthStore()
const router = useRouter()
const loading = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)
const users = ref<ManagedUser[]>([])
const editingId = ref<number | null>(null)

const form = reactive({
  name: '',
  email: '',
  password: '',
  role: 'operador' as UserRole,
  isActive: true,
})

function resetForm() {
  editingId.value = null
  form.name = ''
  form.email = ''
  form.password = ''
  form.role = 'operador'
  form.isActive = true
}

function startEdit(user: ManagedUser) {
  editingId.value = user.id
  form.name = user.name
  form.email = user.email
  form.password = ''
  form.role = user.role
  form.isActive = user.isActive
}

async function loadUsers() {
  loading.value = true
  error.value = null
  try {
    users.value = await fetchUsers()
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao carregar usuários'
  } finally {
    loading.value = false
  }
}

async function onSubmit() {
  if (!form.name.trim() || !form.email.trim()) {
    error.value = 'Nome e e-mail são obrigatórios'
    return
  }

  if (!editingId.value && !form.password) {
    error.value = 'Informe a senha do novo usuário'
    return
  }

  if (form.password && form.password.length < 6) {
    error.value = 'A senha deve ter no mínimo 6 caracteres'
    return
  }

  saving.value = true
  error.value = null

  const payload = {
    name: form.name.trim(),
    email: form.email.trim(),
    password: form.password || undefined,
    role: form.role,
    isActive: form.isActive,
  }

  try {
    if (editingId.value) {
      await updateUser(editingId.value, payload)
    } else {
      await createUser({ ...payload, password: form.password })
    }
    resetForm()
    await loadUsers()
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Não foi possível salvar o usuário'
  } finally {
    saving.value = false
  }
}

async function onDelete(user: ManagedUser) {
  if (user.id === auth.user?.id) {
    error.value = 'Você não pode excluir a própria conta'
    return
  }
  if (!window.confirm(`Excluir o usuário "${user.name}"?`)) return

  try {
    await deleteUser(user.id)
    if (editingId.value === user.id) resetForm()
    await loadUsers()
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao excluir usuário'
  }
}

onMounted(async () => {
  if (!auth.isAdmin) {
    await router.replace({ name: 'dashboard' })
    return
  }
  await loadUsers()
})
</script>

<template>
  <div class="space-y-6">
    <p class="text-sm text-ink-600">
      Gerencie operadores e administradores do VozBox. Apenas usuários com perfil
      <strong>admin</strong> acessam esta área.
    </p>

    <form class="panel p-5" @submit.prevent="onSubmit">
      <h2 class="mb-4 text-base font-semibold text-ink-900 dark:text-ink-50">
        {{ editingId ? 'Editar usuário' : 'Novo usuário' }}
      </h2>

      <div class="grid gap-4 md:grid-cols-2">
        <div>
          <label class="label-field" for="userName">Nome</label>
          <input id="userName" v-model="form.name" class="input-field" type="text" required />
        </div>
        <div>
          <label class="label-field" for="userEmail">E-mail</label>
          <input id="userEmail" v-model="form.email" class="input-field" type="email" required />
        </div>
        <div>
          <label class="label-field" for="userPassword">
            Senha
            <span v-if="editingId" class="font-normal text-ink-400">(deixe em branco para manter)</span>
          </label>
          <input
            id="userPassword"
            v-model="form.password"
            class="input-field"
            type="password"
            :required="!editingId"
            autocomplete="new-password"
          />
        </div>
        <div>
          <label class="label-field" for="userRole">Perfil</label>
          <select id="userRole" v-model="form.role" class="input-field">
            <option value="operador">Operador</option>
            <option value="admin">Administrador</option>
          </select>
        </div>
        <div class="flex items-center gap-2 md:col-span-2">
          <input id="userActive" v-model="form.isActive" class="h-4 w-4 accent-brand-600" type="checkbox" />
          <label for="userActive" class="text-sm text-ink-700">Usuário ativo</label>
        </div>
      </div>

      <div class="mt-4 flex flex-wrap gap-2">
        <button class="btn-primary" type="submit" :disabled="saving">
          {{ saving ? 'Salvando...' : editingId ? 'Salvar alterações' : 'Criar usuário' }}
        </button>
        <button
          v-if="editingId"
          class="btn-ghost border border-ink-200 dark:border-ink-700"
          type="button"
          @click="resetForm"
        >
          Cancelar edição
        </button>
      </div>
    </form>

    <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300" role="alert">
      {{ error }}
    </p>

    <section class="overflow-hidden panel">
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-ink-50 text-xs uppercase tracking-wide text-ink-500 dark:bg-ink-950 dark:text-ink-400">
            <tr>
              <th class="px-4 py-3 font-semibold">Nome</th>
              <th class="px-4 py-3 font-semibold">E-mail</th>
              <th class="px-4 py-3 font-semibold">Perfil</th>
              <th class="px-4 py-3 font-semibold">Status</th>
              <th class="px-4 py-3 font-semibold">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="5" class="px-4 py-10 text-center text-ink-500">Carregando...</td>
            </tr>
            <tr v-else-if="users.length === 0">
              <td colspan="5" class="px-4 py-10 text-center text-ink-500">Nenhum usuário cadastrado.</td>
            </tr>
            <tr
              v-for="user in users"
              v-else
              :key="user.id"
              class="border-t border-ink-100 text-ink-800 dark:border-ink-800 dark:text-ink-100"
            >
              <td class="px-4 py-3 font-medium">{{ user.name }}</td>
              <td class="px-4 py-3">{{ user.email }}</td>
              <td class="px-4 py-3">
                <span
                  class="inline-flex rounded px-2 py-0.5 text-xs font-semibold"
                  :class="user.role === 'admin' ? 'bg-brand-100 text-brand-800' : 'bg-ink-100 text-ink-700'"
                >
                  {{ user.role === 'admin' ? 'Admin' : 'Operador' }}
                </span>
              </td>
              <td class="px-4 py-3">
                <span :class="user.isActive ? 'text-brand-700' : 'text-amber-700'">
                  {{ user.isActive ? 'Ativo' : 'Inativo' }}
                </span>
              </td>
              <td class="px-4 py-3">
                <div class="flex flex-wrap gap-2">
                  <button class="btn-ghost border border-ink-200 dark:border-ink-700" type="button" @click="startEdit(user)">
                    Editar
                  </button>
                  <button
                    class="btn-ghost border border-red-200 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/40"
                    type="button"
                    :disabled="user.id === auth.user?.id"
                    @click="onDelete(user)"
                  >
                    Excluir
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
