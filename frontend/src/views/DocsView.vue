<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { marked } from 'marked'
import { useAuthStore } from '@/stores/auth'
import {
  createDoc,
  deleteDoc,
  fetchDoc,
  fetchDocs,
  updateDoc,
  type DocDetail,
  type DocListItem,
} from '@/services/docsService'
import { formatDateTime } from '@/utils/format'

marked.setOptions({ gfm: true, breaks: true })

const auth = useAuthStore()

const loadingList = ref(false)
const loadingDoc = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)
const docs = ref<DocListItem[]>([])
const selectedSlug = ref<string | null>(null)
const current = ref<DocDetail | null>(null)

const editing = ref(false)
const draftContent = ref('')
const creating = ref(false)
const newSlug = ref('')
const newTitle = ref('')

const renderedHtml = computed(() => {
  const source = editing.value ? draftContent.value : current.value?.content || ''
  if (!source) return ''
  return marked.parse(source) as string
})

async function loadList(preferSlug?: string | null) {
  loadingList.value = true
  error.value = null
  try {
    docs.value = await fetchDocs()
    const target =
      preferSlug && docs.value.some((d) => d.slug === preferSlug)
        ? preferSlug
        : selectedSlug.value && docs.value.some((d) => d.slug === selectedSlug.value)
          ? selectedSlug.value
          : docs.value[0]?.slug || null

    if (target) {
      await openDoc(target)
    } else {
      selectedSlug.value = null
      current.value = null
    }
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao listar documentos'
  } finally {
    loadingList.value = false
  }
}

async function openDoc(slug: string) {
  if (editing.value && draftContent.value !== (current.value?.content || '')) {
    if (!window.confirm('Descartar alterações não salvas?')) return
  }

  loadingDoc.value = true
  error.value = null
  editing.value = false
  creating.value = false
  try {
    current.value = await fetchDoc(slug)
    selectedSlug.value = slug
    draftContent.value = current.value.content
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao abrir documento'
  } finally {
    loadingDoc.value = false
  }
}

function startEdit() {
  if (!auth.isAdmin || !current.value) return
  draftContent.value = current.value.content
  editing.value = true
  creating.value = false
}

function cancelEdit() {
  draftContent.value = current.value?.content || ''
  editing.value = false
}

function startCreate() {
  if (!auth.isAdmin) return
  creating.value = true
  editing.value = true
  selectedSlug.value = null
  current.value = null
  newSlug.value = ''
  newTitle.value = ''
  draftContent.value = '# Novo documento\n\n'
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

watch(newTitle, (title) => {
  if (!creating.value) return
  newSlug.value = slugify(title)
})

async function onSave() {
  if (!auth.isAdmin) return
  saving.value = true
  error.value = null

  try {
    if (creating.value) {
      const slug = slugify(newSlug.value || newTitle.value)
      if (!slug) {
        error.value = 'Informe um slug ou título para o novo documento'
        return
      }
      let content = draftContent.value
      if (newTitle.value.trim() && !/^#\s+/m.test(content)) {
        content = `# ${newTitle.value.trim()}\n\n${content}`
      } else if (newTitle.value.trim() && content.startsWith('# Novo documento')) {
        content = content.replace(/^#\s+Novo documento/m, `# ${newTitle.value.trim()}`)
      }
      const doc = await createDoc({ slug, content })
      creating.value = false
      editing.value = false
      await loadList(doc.slug)
    } else if (selectedSlug.value) {
      const doc = await updateDoc(selectedSlug.value, draftContent.value)
      current.value = doc
      editing.value = false
      await loadList(doc.slug)
    }
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Não foi possível salvar o documento'
  } finally {
    saving.value = false
  }
}

async function onDelete() {
  if (!auth.isAdmin || !selectedSlug.value) return
  if (!window.confirm(`Excluir o documento "${current.value?.title || selectedSlug.value}"?`)) {
    return
  }
  try {
    await deleteDoc(selectedSlug.value)
    editing.value = false
    selectedSlug.value = null
    current.value = null
    await loadList(null)
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao excluir documento'
  }
}

onMounted(() => loadList())
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-ink-600 dark:text-ink-300">
        Documentação interna em Markdown.
        <span v-if="auth.isAdmin">Você pode criar e editar.</span>
        <span v-else>Somente leitura.</span>
      </p>
      <button
        v-if="auth.isAdmin"
        class="btn-primary"
        type="button"
        @click="startCreate"
      >
        Novo documento
      </button>
    </div>

    <p
      v-if="error"
      class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
      role="alert"
    >
      {{ error }}
    </p>

    <div class="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <!-- Lista -->
      <aside class="panel overflow-hidden">
        <div class="border-b border-ink-100 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-ink-500 dark:border-ink-800">
          Arquivos
        </div>
        <div v-if="loadingList" class="px-3 py-8 text-center text-sm text-ink-500">Carregando...</div>
        <ul v-else-if="docs.length === 0" class="px-3 py-8 text-center text-sm text-ink-500">
          Nenhum documento.
        </ul>
        <ul v-else class="max-h-[28rem] overflow-y-auto py-1">
          <li v-for="doc in docs" :key="doc.slug">
            <button
              type="button"
              class="flex w-full flex-col items-start px-3 py-2 text-left text-sm transition"
              :class="
                selectedSlug === doc.slug && !creating
                  ? 'bg-brand-600 text-white'
                  : 'text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-white/10'
              "
              @click="openDoc(doc.slug)"
            >
              <span class="font-medium">{{ doc.title }}</span>
              <span
                class="mt-0.5 text-xs opacity-80"
                :class="selectedSlug === doc.slug && !creating ? 'text-white/80' : 'text-ink-500'"
              >
                {{ doc.slug }}.md
              </span>
            </button>
          </li>
        </ul>
      </aside>

      <!-- Conteúdo -->
      <section class="panel min-h-[24rem] overflow-hidden">
        <div
          class="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 px-4 py-3 dark:border-ink-800"
        >
          <div class="min-w-0">
            <template v-if="creating">
              <input
                v-model="newTitle"
                class="input-field mb-2"
                type="text"
                placeholder="Título do documento"
              />
              <input
                v-model="newSlug"
                class="input-field"
                type="text"
                placeholder="slug-do-arquivo (sem .md)"
              />
            </template>
            <template v-else-if="current">
              <h2 class="truncate text-base font-semibold text-ink-900 dark:text-ink-50">
                {{ current.title }}
              </h2>
              <p class="text-xs text-ink-500">
                {{ current.slug }}.md
                <span v-if="current.updatedAt"> · {{ formatDateTime(current.updatedAt) }}</span>
              </p>
            </template>
            <p v-else class="text-sm text-ink-500">Selecione um documento na lista.</p>
          </div>

          <div v-if="auth.isAdmin" class="flex flex-wrap gap-2">
            <template v-if="editing">
              <button
                class="btn-primary"
                type="button"
                :disabled="saving"
                @click="onSave"
              >
                {{ saving ? 'Salvando...' : 'Salvar' }}
              </button>
              <button
                class="btn-ghost border border-ink-200 dark:border-ink-700"
                type="button"
                :disabled="saving"
                @click="creating ? ((creating = false), (editing = false), loadList()) : cancelEdit()"
              >
                Cancelar
              </button>
            </template>
            <template v-else-if="current">
              <button
                class="btn-ghost border border-ink-200 dark:border-ink-700"
                type="button"
                @click="startEdit"
              >
                Editar
              </button>
              <button
                class="btn-ghost border border-red-200 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/40"
                type="button"
                @click="onDelete"
              >
                Excluir
              </button>
            </template>
          </div>
        </div>

        <div v-if="loadingDoc" class="px-4 py-10 text-center text-sm text-ink-500">
          Carregando documento...
        </div>

        <div v-else-if="editing" class="grid gap-0 lg:grid-cols-2">
          <textarea
            v-model="draftContent"
            class="min-h-[22rem] w-full resize-y border-0 border-b border-ink-100 bg-transparent p-4 font-mono text-sm text-ink-800 outline-none focus:ring-0 dark:border-ink-800 dark:text-ink-100 lg:border-b-0 lg:border-r"
            spellcheck="true"
            aria-label="Editor Markdown"
          />
          <div
            class="markdown-body max-h-[32rem] overflow-y-auto p-4 text-sm text-ink-800 dark:text-ink-100"
            v-html="renderedHtml"
          />
        </div>

        <div
          v-else-if="current"
          class="markdown-body max-w-none p-5 text-ink-800 dark:text-ink-100"
          v-html="renderedHtml"
        />
      </section>
    </div>
  </div>
</template>

<style scoped>
.markdown-body :deep(h1) {
  @apply mb-3 text-2xl font-semibold tracking-tight text-ink-900 dark:text-ink-50;
}
.markdown-body :deep(h2) {
  @apply mb-2 mt-6 text-xl font-semibold text-ink-900 dark:text-ink-50;
}
.markdown-body :deep(h3) {
  @apply mb-2 mt-4 text-lg font-semibold text-ink-900 dark:text-ink-50;
}
.markdown-body :deep(p) {
  @apply mb-3 leading-relaxed;
}
.markdown-body :deep(ul) {
  @apply mb-3 list-disc space-y-1 pl-5;
}
.markdown-body :deep(ol) {
  @apply mb-3 list-decimal space-y-1 pl-5;
}
.markdown-body :deep(code) {
  @apply rounded bg-ink-100 px-1 py-0.5 font-mono text-[0.85em] dark:bg-ink-800;
}
.markdown-body :deep(pre) {
  @apply mb-3 overflow-x-auto rounded-md bg-ink-950 p-3 text-ink-100;
}
.markdown-body :deep(pre code) {
  @apply bg-transparent p-0 text-inherit;
}
.markdown-body :deep(a) {
  @apply text-brand-700 underline dark:text-brand-300;
}
.markdown-body :deep(blockquote) {
  @apply mb-3 border-l-4 border-ink-300 pl-3 text-ink-600 dark:border-ink-600 dark:text-ink-300;
}
.markdown-body :deep(hr) {
  @apply my-6 border-ink-200 dark:border-ink-700;
}
.markdown-body :deep(table) {
  @apply mb-3 w-full border-collapse text-left text-sm;
}
.markdown-body :deep(th),
.markdown-body :deep(td) {
  @apply border border-ink-200 px-2 py-1 dark:border-ink-700;
}
</style>
