<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import {
  createTodo,
  deleteTodo,
  fetchTodos,
  toggleTodo,
  updateTodo,
} from '@/services/todoService'
import type { TodoItem } from '@/types/api'
import { formatDateTime } from '@/utils/format'

const route = useRoute()

const loading = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)
const todos = ref<TodoItem[]>([])
const filter = ref<'all' | 'pending' | 'done'>(
  route.query.filter === 'pending' || route.query.filter === 'done'
    ? route.query.filter
    : 'all'
)
const editingId = ref<number | null>(null)

const form = reactive({
  title: '',
  description: '',
  phone: '',
  dueAt: '',
})

const visibleTodos = computed(() => {
  if (filter.value === 'pending') return todos.value.filter((t) => !t.isDone)
  if (filter.value === 'done') return todos.value.filter((t) => t.isDone)
  return todos.value
})

const pendingCount = computed(() => todos.value.filter((t) => !t.isDone).length)

function resetForm() {
  form.title = ''
  form.description = ''
  form.phone = ''
  form.dueAt = ''
  editingId.value = null
}

function toDatetimeLocal(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function loadTodos() {
  loading.value = true
  error.value = null
  try {
    todos.value = await fetchTodos()
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao carregar lembretes'
  } finally {
    loading.value = false
  }
}

function startEdit(todo: TodoItem) {
  editingId.value = todo.id
  form.title = todo.title
  form.description = todo.description || ''
  form.phone = todo.phone || ''
  form.dueAt = toDatetimeLocal(todo.dueAt)
}

async function onSubmit() {
  if (!form.title.trim()) {
    error.value = 'Informe o título do lembrete'
    return
  }

  saving.value = true
  error.value = null

  const payload = {
    title: form.title.trim(),
    description: form.description.trim() || null,
    phone: form.phone.trim() || null,
    dueAt: form.dueAt || null,
  }

  try {
    if (editingId.value) {
      await updateTodo(editingId.value, payload)
    } else {
      await createTodo(payload)
    }
    resetForm()
    await loadTodos()
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Não foi possível salvar o lembrete'
  } finally {
    saving.value = false
  }
}

async function onToggle(todo: TodoItem) {
  try {
    await toggleTodo(todo.id)
    await loadTodos()
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao atualizar status'
  }
}

async function onDelete(todo: TodoItem) {
  if (!window.confirm(`Remover o lembrete "${todo.title}"?`)) return
  try {
    await deleteTodo(todo.id)
    if (editingId.value === todo.id) resetForm()
    await loadTodos()
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao remover lembrete'
  }
}

onMounted(loadTodos)
</script>

<template>
  <div class="space-y-6">
    <form class="panel p-5" @submit.prevent="onSubmit">
      <div class="mb-4 flex items-center justify-between gap-3">
        <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">
          {{ editingId ? 'Editar lembrete' : 'Novo lembrete de retorno' }}
        </h2>
        <p class="text-sm text-ink-500">{{ pendingCount }} pendente(s)</p>
      </div>

      <div class="grid gap-4 md:grid-cols-2">
        <div class="md:col-span-2">
          <label class="label-field" for="todoTitle">Título</label>
          <input
            id="todoTitle"
            v-model="form.title"
            class="input-field"
            type="text"
            maxlength="200"
            placeholder="Ex: Retornar cliente 11999990000"
            required
          />
        </div>
        <div>
          <label class="label-field" for="todoPhone">Telefone</label>
          <input
            id="todoPhone"
            v-model="form.phone"
            class="input-field"
            type="text"
            placeholder="Opcional"
          />
        </div>
        <div>
          <label class="label-field" for="todoDue">Prazo</label>
          <input id="todoDue" v-model="form.dueAt" class="input-field" type="datetime-local" />
        </div>
        <div class="md:col-span-2">
          <label class="label-field" for="todoDesc">Observações</label>
          <textarea
            id="todoDesc"
            v-model="form.description"
            class="input-field min-h-[88px] resize-y"
            placeholder="Detalhes do retorno..."
          />
        </div>
      </div>

      <div class="mt-4 flex flex-wrap gap-2">
        <button class="btn-primary" type="submit" :disabled="saving">
          {{ saving ? 'Salvando...' : editingId ? 'Salvar alterações' : 'Adicionar' }}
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

    <section class="panel">
      <div class="flex flex-wrap items-center gap-2 border-b border-ink-100 px-4 py-3">
        <button
          type="button"
          class="rounded-md px-3 py-1.5 text-sm font-medium"
          :class="filter === 'all' ? 'bg-brand-600 text-white' : 'text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-white/10'"
          @click="filter = 'all'"
        >
          Todos
        </button>
        <button
          type="button"
          class="rounded-md px-3 py-1.5 text-sm font-medium"
          :class="filter === 'pending' ? 'bg-brand-600 text-white' : 'text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-white/10'"
          @click="filter = 'pending'"
        >
          Pendentes
        </button>
        <button
          type="button"
          class="rounded-md px-3 py-1.5 text-sm font-medium"
          :class="filter === 'done' ? 'bg-brand-600 text-white' : 'text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-white/10'"
          @click="filter = 'done'"
        >
          Concluídos
        </button>
      </div>

      <div v-if="loading" class="px-4 py-10 text-center text-sm text-ink-500">Carregando...</div>

      <ul v-else-if="visibleTodos.length === 0" class="px-4 py-10 text-center text-sm text-ink-500">
        Nenhum lembrete nesta lista.
      </ul>

      <ul v-else class="divide-y divide-ink-100">
        <li
          v-for="todo in visibleTodos"
          :key="todo.id"
          class="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-start gap-3">
              <input
                class="mt-1 h-4 w-4 accent-brand-600"
                type="checkbox"
                :checked="todo.isDone"
                :aria-label="`Marcar ${todo.title}`"
                @change="onToggle(todo)"
              />
              <div class="min-w-0">
                <p
                  class="font-medium text-ink-900 dark:text-ink-50"
                  :class="{ 'text-ink-400 line-through': todo.isDone }"
                >
                  {{ todo.title }}
                </p>
                <p v-if="todo.description" class="mt-1 text-sm text-ink-600">{{ todo.description }}</p>
                <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
                  <span v-if="todo.phone">Tel: {{ todo.phone }}</span>
                  <span>Prazo: {{ formatDateTime(todo.dueAt) }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="flex shrink-0 gap-2 sm:pl-4">
            <button class="btn-ghost border border-ink-200 dark:border-ink-700" type="button" @click="startEdit(todo)">
              Editar
            </button>
            <button
              class="btn-ghost border border-red-200 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/40"
              type="button"
              @click="onDelete(todo)"
            >
              Excluir
            </button>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
