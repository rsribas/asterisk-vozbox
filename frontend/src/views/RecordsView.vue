<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import PaginationBar from '@/components/PaginationBar.vue'
import { completeRecord, fetchRecords } from '@/services/recordService'
import type { PartialRecordItem, PartialRecordStatus, PartialRecordType } from '@/types/api'
import { formatDateTime } from '@/utils/format'

const PAGE_SIZE = 20
const route = useRoute()

const RECORD_TYPE_OPTIONS: { value: PartialRecordType; label: string }[] = [
  { value: 1, label: 'Cemig' },
  { value: 3, label: 'Pix' },
  { value: 4, label: 'Adm' },
  { value: 5, label: 'Cartão crédito' },
  { value: 6, label: 'Boleto' },
  { value: 7, label: 'Copasa' },
  { value: 8, label: 'Ficha nova' },
]

const loading = ref(false)
const completingId = ref<number | null>(null)
const error = ref<string | null>(null)
const rows = ref<PartialRecordItem[]>([])
const page = ref(1)
const total = ref(0)
const totalPages = ref(0)

const playingId = ref<number | null>(null)
const audioUrl = ref<string | null>(null)

const initialStatus =
  route.query.status === '0' || route.query.status === '1' ? route.query.status : ''

const filters = reactive({
  status: initialStatus as '' | '0' | '1',
  type: '' as '' | `${PartialRecordType}`,
  src: '',
  dst: '',
})

function statusLabel(status: PartialRecordStatus): string {
  return status === 1 ? 'Pendente' : 'Concluído'
}

function statusClass(status: PartialRecordStatus): string {
  return status === 1
    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
    : 'bg-brand-100 text-brand-800 dark:bg-brand-950/40 dark:text-brand-300'
}

async function loadRecords(resetPage = false) {
  if (resetPage) page.value = 1

  loading.value = true
  error.value = null

  try {
    const result = await fetchRecords({
      status:
        filters.status === ''
          ? undefined
          : (Number(filters.status) as PartialRecordStatus),
      type:
        filters.type === '' ? undefined : (Number(filters.type) as PartialRecordType),
      src: filters.src.trim() || undefined,
      dst: filters.dst.trim() || undefined,
      limit: PAGE_SIZE,
      offset: (page.value - 1) * PAGE_SIZE,
    })

    rows.value = result.data
    total.value = result.pagination.total
    totalPages.value = result.pagination.totalPages
    page.value = result.pagination.page
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao carregar registros'
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  filters.status = ''
  filters.type = ''
  filters.src = ''
  filters.dst = ''
  void loadRecords(true)
}

function prevPage() {
  if (page.value <= 1) return
  page.value -= 1
  void loadRecords()
}

function nextPage() {
  if (page.value >= totalPages.value) return
  page.value += 1
  void loadRecords()
}

function playAudio(row: PartialRecordItem) {
  if (!row.audioUrl) {
    error.value =
      'Áudio indisponível: configure PARCIAL_RECORDS_URL no backend ou verifique o userfield'
    return
  }
  error.value = null
  playingId.value = row.id
  audioUrl.value = row.audioUrl
}

async function onComplete(row: PartialRecordItem) {
  if (row.status === 0) return
  if (!window.confirm(`Concluir o registro #${row.id}?`)) return

  completingId.value = row.id
  error.value = null
  try {
    await completeRecord(row.id)
    await loadRecords()
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao concluir registro'
  } finally {
    completingId.value = null
  }
}

onMounted(() => loadRecords(true))
</script>

<template>
  <div class="space-y-6">
    <section class="panel p-5">
      <div class="mb-4">
        <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">Filtros</h2>
        <p class="mt-1 text-sm text-ink-500">
          Monitoria dos registros enviados pelo Asterisk AGI.
        </p>
      </div>

      <form
        class="grid gap-4 md:grid-cols-2 lg:grid-cols-4"
        @submit.prevent="loadRecords(true)"
      >
        <div>
          <label class="label-field" for="recStatus">Status</label>
          <select id="recStatus" v-model="filters.status" class="input-field">
            <option value="">Todos</option>
            <option value="1">Pendente</option>
            <option value="0">Concluído</option>
          </select>
        </div>
        <div>
          <label class="label-field" for="recType">Tipo</label>
          <select id="recType" v-model="filters.type" class="input-field">
            <option value="">Todos</option>
            <option
              v-for="opt in RECORD_TYPE_OPTIONS"
              :key="opt.value"
              :value="String(opt.value)"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>
        <div>
          <label class="label-field" for="recSrc">Origem (src)</label>
          <input
            id="recSrc"
            v-model="filters.src"
            class="input-field"
            type="text"
            placeholder="Ex: 11999990000"
          />
        </div>
        <div>
          <label class="label-field" for="recDst">Destino (dst)</label>
          <input
            id="recDst"
            v-model="filters.dst"
            class="input-field"
            type="text"
            placeholder="Ex: 1001"
          />
        </div>
        <div class="flex flex-wrap gap-2 md:col-span-2 lg:col-span-4">
          <button class="btn-primary" type="submit" :disabled="loading">Filtrar</button>
          <button
            class="btn-ghost border border-ink-200 dark:border-ink-700"
            type="button"
            :disabled="loading"
            @click="resetFilters"
          >
            Limpar
          </button>
        </div>
      </form>
    </section>

    <p
      v-if="error"
      class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
      role="alert"
    >
      {{ error }}
    </p>

    <div
      v-if="audioUrl"
      class="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p class="text-sm text-ink-600 dark:text-ink-300">
        Reproduzindo registro #{{ playingId }}
      </p>
      <audio class="w-full max-w-xl" controls autoplay :src="audioUrl" />
      <button
        class="btn-ghost border border-ink-200 dark:border-ink-700"
        type="button"
        @click="audioUrl = null; playingId = null"
      >
        Fechar
      </button>
    </div>

    <section class="overflow-hidden panel">
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead
            class="bg-ink-50 text-xs uppercase tracking-wide text-ink-500 dark:bg-ink-950 dark:text-ink-400"
          >
            <tr>
              <th class="px-4 py-3 font-semibold">Data/Hora</th>
              <th class="px-4 py-3 font-semibold">Origem</th>
              <th class="px-4 py-3 font-semibold">Destino</th>
              <th class="px-4 py-3 font-semibold">Tipo</th>
              <th class="px-4 py-3 font-semibold">Status</th>
              <th class="px-4 py-3 font-semibold">Concluído por</th>
              <th class="px-4 py-3 font-semibold">Áudio</th>
              <th class="px-4 py-3 font-semibold">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="8" class="px-4 py-10 text-center text-ink-500">
                Carregando registros...
              </td>
            </tr>
            <tr v-else-if="rows.length === 0">
              <td colspan="8" class="px-4 py-10 text-center text-ink-500">
                Nenhum registro encontrado para os filtros informados.
              </td>
            </tr>
            <tr
              v-for="row in rows"
              v-else
              :key="row.id"
              class="border-t border-ink-100 text-ink-800 hover:bg-brand-50/40 dark:border-ink-800 dark:text-ink-100 dark:hover:bg-brand-950/40"
            >
              <td class="whitespace-nowrap px-4 py-3">
                {{ formatDateTime(row.createdAt) }}
              </td>
              <td class="px-4 py-3 font-medium">{{ row.src || '—' }}</td>
              <td class="px-4 py-3">{{ row.dst || '—' }}</td>
              <td class="px-4 py-3">{{ row.typeLabel }}</td>
              <td class="px-4 py-3">
                <span
                  class="inline-flex rounded px-2 py-0.5 text-xs font-semibold"
                  :class="statusClass(row.status)"
                >
                  {{ statusLabel(row.status) }}
                </span>
              </td>
              <td
                class="max-w-[10rem] truncate px-4 py-3 text-ink-600 dark:text-ink-300"
                :title="row.completedBy?.email || undefined"
              >
                {{ row.completedBy?.name || '—' }}
              </td>
              <td class="max-w-[12rem] truncate px-4 py-3 text-ink-500" :title="row.userfield">
                {{ row.userfield || '—' }}
              </td>
              <td class="whitespace-nowrap px-4 py-3">
                <div class="flex flex-wrap gap-2">
                  <button
                    class="btn-ghost border border-ink-200 dark:border-ink-700"
                    type="button"
                    :disabled="!row.audioUrl"
                    title="Escutar áudio WAV"
                    @click="playAudio(row)"
                  >
                    Escutar
                  </button>
                  <button
                    v-if="row.status === 1"
                    class="btn-primary"
                    type="button"
                    :disabled="completingId === row.id"
                    @click="onComplete(row)"
                  >
                    {{ completingId === row.id ? '...' : 'Concluir' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        :page="page"
        :total-pages="totalPages"
        :total="total"
        :limit="PAGE_SIZE"
        :loading="loading"
        @prev="prevPage"
        @next="nextPage"
      />
    </section>
  </div>
</template>
