<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import {
  fetchStorageStatus,
  getObjectSignedUrl,
  listStorageObjects,
  type S3ObjectItem,
  type StorageStatus,
} from '@/services/storageService'
import { formatDateTime, formatNumber } from '@/utils/format'

const auth = useAuthStore()
const loading = ref(false)
const loadingMore = ref(false)
const error = ref<string | null>(null)
const status = ref<StorageStatus | null>(null)
const items = ref<S3ObjectItem[]>([])
const search = ref('')
const bucket = ref('')
const nextToken = ref<string | null>(null)
const playingKey = ref<string | null>(null)
const audioUrl = ref<string | null>(null)

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i += 1
  }
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

async function loadStatus() {
  status.value = await fetchStorageStatus()
}

async function loadObjects(reset = true) {
  if (!status.value?.configured) return

  if (reset) {
    loading.value = true
    nextToken.value = null
    items.value = []
  } else {
    loadingMore.value = true
  }
  error.value = null

  try {
    const result = await listStorageObjects({
      search: search.value.trim() || undefined,
      continuationToken: reset ? undefined : nextToken.value || undefined,
      maxKeys: 50,
    })

    items.value = reset ? result.data : [...items.value, ...result.data]
    nextToken.value = result.nextContinuationToken
    bucket.value = result.bucket
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao listar objetos no S3'
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

async function onSearch() {
  await loadObjects(true)
}

async function playOrOpen(item: S3ObjectItem) {
  error.value = null
  try {
    const signed = await getObjectSignedUrl(item.key)
    playingKey.value = item.key
    audioUrl.value = signed.url
    // Abre também em nova aba para download/stream genérico
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Não foi possível gerar o link da gravação'
  }
}

async function openExternal(item: S3ObjectItem) {
  try {
    const signed = await getObjectSignedUrl(item.key)
    window.open(signed.url, '_blank', 'noopener,noreferrer')
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Não foi possível abrir a gravação'
  }
}

onMounted(async () => {
  try {
    await loadStatus()
    if (status.value?.configured) {
      await loadObjects(true)
    }
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao verificar armazenamento'
  }
})
</script>

<template>
  <div class="space-y-6">
    <p class="text-sm text-ink-600 dark:text-ink-300">
      Consulte e ouça gravações armazenadas no bucket S3 configurado.
      <template v-if="auth.isAdmin">
        Credenciais em
        <RouterLink class="font-medium text-brand-700 underline dark:text-brand-300" to="/configuracoes/armazenamento">
          Configurações → Armazenamento
        </RouterLink>.
      </template>
    </p>

    <div
      v-if="status && !status.configured"
      class="panel p-5 text-sm text-amber-800 dark:text-amber-200"
    >
      Nenhum bucket S3 configurado.
      <span v-if="auth.isAdmin">
        Acesse
        <RouterLink class="underline" to="/configuracoes/armazenamento">Configurações de Armazenamento</RouterLink>
        para cadastrar as credenciais.
      </span>
      <span v-else>Peça a um administrador para configurar o armazenamento.</span>
    </div>

    <template v-else-if="status?.configured">
      <form class="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-end" @submit.prevent="onSearch">
        <div class="flex-1">
          <label class="label-field" for="recSearch">Buscar no nome do arquivo</label>
          <input
            id="recSearch"
            v-model="search"
            class="input-field"
            type="search"
            placeholder="Ex: 0987342339 — trecho do nome (busca sob o prefixo configurado)"
          />
        </div>
        <button class="btn-primary" type="submit" :disabled="loading">
          {{ loading ? 'Buscando...' : 'Buscar' }}
        </button>
      </form>

      <section
        v-if="audioUrl"
        class="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <p class="min-w-0 flex-1 truncate text-sm font-medium text-ink-700 dark:text-ink-300" :title="playingKey || undefined">
          Reproduzindo: {{ playingKey }}
        </p>
        <audio class="w-full max-w-xl" controls autoplay :src="audioUrl" />
        <button
          class="btn-ghost shrink-0 border border-ink-200 dark:border-ink-700"
          type="button"
          @click="audioUrl = null; playingKey = null"
        >
          Fechar
        </button>
      </section>

      <div class="text-sm text-ink-500 dark:text-ink-400">
        Bucket: <span class="font-medium text-ink-800 dark:text-ink-200">{{ bucket || status.config?.bucket }}</span>
        <span v-if="status.config?.prefix"> · Prefixo: {{ status.config.prefix }}</span>
        · Contém no nome · sob o prefixo
        · {{ formatNumber(items.length) }} item(ns) carregado(s)
      </div>
    </template>

    <p
      v-if="error"
      class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
      role="alert"
    >
      {{ error }}
    </p>

    <section v-if="status?.configured" class="panel overflow-hidden">
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-ink-50 text-xs uppercase tracking-wide text-ink-500 dark:bg-ink-950 dark:text-ink-400">
            <tr>
              <th class="px-4 py-3 font-semibold">Arquivo</th>
              <th class="px-4 py-3 font-semibold">Tamanho</th>
              <th class="px-4 py-3 font-semibold">Modificado</th>
              <th class="px-4 py-3 font-semibold">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="4" class="px-4 py-10 text-center text-ink-500">Carregando...</td>
            </tr>
            <tr v-else-if="items.length === 0">
              <td colspan="4" class="px-4 py-10 text-center text-ink-500">
                Nenhum objeto encontrado.
              </td>
            </tr>
            <tr
              v-for="item in items"
              v-else
              :key="item.key"
              class="border-t border-ink-100 text-ink-800 dark:border-ink-800 dark:text-ink-100"
            >
              <td class="max-w-[28rem] px-4 py-3">
                <p class="truncate font-medium" :title="item.key">{{ item.name }}</p>
                <p class="truncate text-xs text-ink-500" :title="item.key">{{ item.key }}</p>
              </td>
              <td class="whitespace-nowrap px-4 py-3 tabular-nums">{{ formatBytes(item.size) }}</td>
              <td class="whitespace-nowrap px-4 py-3">{{ formatDateTime(item.lastModified) }}</td>
              <td class="px-4 py-3">
                <div class="flex flex-wrap gap-2">
                  <button
                    class="btn-ghost border border-ink-200 dark:border-ink-700"
                    type="button"
                    @click="playOrOpen(item)"
                  >
                    Ouvir
                  </button>
                  <button
                    class="btn-ghost border border-ink-200 dark:border-ink-700"
                    type="button"
                    @click="openExternal(item)"
                  >
                    Abrir
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="nextToken" class="border-t border-ink-100 p-4 dark:border-ink-800">
        <button
          class="btn-primary"
          type="button"
          :disabled="loadingMore"
          @click="loadObjects(false)"
        >
          {{ loadingMore ? 'Carregando...' : 'Carregar mais' }}
        </button>
      </div>
    </section>
  </div>
</template>
