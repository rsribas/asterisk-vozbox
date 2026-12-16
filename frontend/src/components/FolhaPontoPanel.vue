<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import PaginationBar from '@/components/PaginationBar.vue'
import { downloadFolhaPontoPdf, fetchFacilidades } from '@/services/facilidadeService'
import type { FacilidadeItem } from '@/types/api'
import { formatDateTime, formatDuration, todayInputValue } from '@/utils/format'

const PAGE_SIZE = 50

type JornadaRow = {
  extension: string
  entradaAt: string | null
  saidaAt: string | null
  duracaoSegundos: number | null
  incompleta: boolean
  motivoIncompleta: string | null
}

const loading = ref(false)
const downloading = ref(false)
const error = ref<string | null>(null)
const rows = ref<FacilidadeItem[]>([])
const page = ref(1)
const total = ref(0)
const totalPages = ref(0)

const filters = reactive({
  dataInicio: todayInputValue(),
  dataFim: todayInputValue(),
  extension: '',
})

function parseTs(value: string): number {
  const raw = value.trim()
  const normalized =
    /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(raw) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(raw)
      ? raw.replace(' ', 'T') + '-03:00'
      : raw
  return new Date(normalized).getTime()
}

/** Pareia entrada/saída por ramal (mesma regra do backend). */
const jornadas = computed<JornadaRow[]>(() => {
  const byExt = new Map<string, FacilidadeItem[]>()
  for (const row of rows.value) {
    const list = byExt.get(row.extension) ?? []
    list.push(row)
    byExt.set(row.extension, list)
  }

  const result: JornadaRow[] = []

  for (const [extension, events] of byExt) {
    const sorted = [...events].sort((a, b) => parseTs(a.createdAt) - parseTs(b.createdAt))
    let open: FacilidadeItem | null = null

    for (const event of sorted) {
      if (event.code === 1) {
        if (open) {
          result.push({
            extension,
            entradaAt: open.createdAt,
            saidaAt: null,
            duracaoSegundos: null,
            incompleta: true,
            motivoIncompleta: 'Sem saída',
          })
        }
        open = event
        continue
      }

      if (event.code === 2) {
        if (!open) {
          result.push({
            extension,
            entradaAt: null,
            saidaAt: event.createdAt,
            duracaoSegundos: null,
            incompleta: true,
            motivoIncompleta: 'Sem entrada',
          })
          continue
        }

        const duracaoSegundos = Math.max(
          0,
          Math.floor((parseTs(event.createdAt) - parseTs(open.createdAt)) / 1000)
        )
        result.push({
          extension,
          entradaAt: open.createdAt,
          saidaAt: event.createdAt,
          duracaoSegundos,
          incompleta: false,
          motivoIncompleta: null,
        })
        open = null
      }
    }

    if (open) {
      result.push({
        extension,
        entradaAt: open.createdAt,
        saidaAt: null,
        duracaoSegundos: null,
        incompleta: true,
        motivoIncompleta: 'Sem saída',
      })
    }
  }

  return result
})

const totalHorasFechadas = computed(() =>
  jornadas.value.reduce((acc, j) => acc + (j.duracaoSegundos ?? 0), 0)
)

function codeClass(code: number): string {
  return code === 1
    ? 'bg-brand-100 text-brand-800 dark:bg-brand-950/40 dark:text-brand-300'
    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
}

async function load(resetPage = false) {
  if (resetPage) page.value = 1
  if (!filters.dataInicio || !filters.dataFim) {
    error.value = 'Informe o período'
    return
  }

  loading.value = true
  error.value = null
  try {
    const result = await fetchFacilidades({
      extension: filters.extension.trim() || undefined,
      code: '1,2',
      dataInicio: filters.dataInicio,
      dataFim: filters.dataFim,
      limit: PAGE_SIZE,
      offset: (page.value - 1) * PAGE_SIZE,
    })
    rows.value = result.data
    total.value = result.pagination.total
    totalPages.value = result.pagination.totalPages
    page.value = result.pagination.page
  } catch (err) {
    rows.value = []
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao carregar folha de ponto'
  } finally {
    loading.value = false
  }
}

async function onSubmit() {
  await load(true)
}

async function onPrevPage() {
  if (page.value <= 1) return
  page.value -= 1
  await load(false)
}

async function onNextPage() {
  if (page.value >= totalPages.value) return
  page.value += 1
  await load(false)
}

async function onDownloadPdf() {
  if (!filters.dataInicio || !filters.dataFim) {
    error.value = 'Informe o período para gerar o PDF'
    return
  }

  downloading.value = true
  error.value = null
  try {
    await downloadFolhaPontoPdf({
      extension: filters.extension.trim() || undefined,
      dataInicio: filters.dataInicio,
      dataFim: filters.dataFim,
    })
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao gerar PDF'
  } finally {
    downloading.value = false
  }
}

onMounted(() => {
  void load(true)
})
</script>

<template>
  <div class="space-y-6">
    <p class="max-w-3xl text-sm text-ink-600 dark:text-ink-300">
      Batidas de ponto por ramal (*91 entrada / *92 saída). Use
      <span class="font-medium">Gerar PDF</span> para imprimir a folha do período.
    </p>

    <form class="panel grid gap-4 p-5 md:grid-cols-4" @submit.prevent="onSubmit">
      <div>
        <label class="label-field" for="pontoInicio">Data início</label>
        <input
          id="pontoInicio"
          v-model="filters.dataInicio"
          class="input-field"
          type="date"
          required
        />
      </div>
      <div>
        <label class="label-field" for="pontoFim">Data fim</label>
        <input id="pontoFim" v-model="filters.dataFim" class="input-field" type="date" required />
      </div>
      <div>
        <label class="label-field" for="pontoRamal">Ramal</label>
        <input
          id="pontoRamal"
          v-model="filters.extension"
          class="input-field"
          type="text"
          placeholder="Todos"
          maxlength="32"
        />
      </div>
      <div class="flex flex-wrap items-end gap-2">
        <button class="btn-primary flex-1" type="submit" :disabled="loading">
          {{ loading ? 'Carregando...' : 'Consultar' }}
        </button>
        <button
          class="btn-ghost border border-ink-200 dark:border-ink-700"
          type="button"
          :disabled="downloading || loading"
          @click="onDownloadPdf"
        >
          {{ downloading ? 'Gerando...' : 'Gerar PDF' }}
        </button>
      </div>
    </form>

    <p
      v-if="error"
      class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
      role="alert"
    >
      {{ error }}
    </p>

    <section
      v-if="rows.length || jornadas.length"
      class="panel grid gap-3 p-4 text-sm text-ink-600 dark:text-ink-300 sm:grid-cols-3"
    >
      <p>
        <span class="text-ink-500">Batidas</span>
        <span class="ml-2 font-semibold text-ink-900 dark:text-ink-50">{{ total }}</span>
      </p>
      <p>
        <span class="text-ink-500">Jornadas (página)</span>
        <span class="ml-2 font-semibold text-ink-900 dark:text-ink-50">{{
          jornadas.length
        }}</span>
      </p>
      <p>
        <span class="text-ink-500">Horas fechadas (página)</span>
        <span class="ml-2 font-semibold text-ink-900 dark:text-ink-50">{{
          formatDuration(totalHorasFechadas)
        }}</span>
      </p>
    </section>

    <section class="panel overflow-hidden">
      <div class="border-b border-ink-100 px-4 py-3 dark:border-ink-800">
        <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">Jornadas</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead
            class="bg-ink-50 text-xs uppercase tracking-wide text-ink-500 dark:bg-ink-950 dark:text-ink-400"
          >
            <tr>
              <th class="px-4 py-3 font-medium">Ramal</th>
              <th class="px-4 py-3 font-medium">Entrada</th>
              <th class="px-4 py-3 font-medium">Saída</th>
              <th class="px-4 py-3 font-medium">Horas</th>
              <th class="px-4 py-3 font-medium">Obs.</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-ink-100 dark:divide-ink-800">
            <tr v-if="!loading && jornadas.length === 0">
              <td colspan="5" class="px-4 py-8 text-center text-ink-500">
                Nenhum registro no período.
              </td>
            </tr>
            <tr v-for="(j, idx) in jornadas" :key="`${j.extension}-${idx}`">
              <td class="px-4 py-3 font-medium text-ink-900 dark:text-ink-50">
                {{ j.extension }}
              </td>
              <td class="px-4 py-3">{{ formatDateTime(j.entradaAt) }}</td>
              <td class="px-4 py-3">{{ formatDateTime(j.saidaAt) }}</td>
              <td class="px-4 py-3">
                {{ j.duracaoSegundos !== null ? formatDuration(j.duracaoSegundos) : '—' }}
              </td>
              <td class="px-4 py-3">
                <span
                  v-if="j.incompleta"
                  class="rounded px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                >
                  {{ j.motivoIncompleta }}
                </span>
                <span v-else class="text-ink-400">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel overflow-hidden">
      <div class="border-b border-ink-100 px-4 py-3 dark:border-ink-800">
        <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">Batidas</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead
            class="bg-ink-50 text-xs uppercase tracking-wide text-ink-500 dark:bg-ink-950 dark:text-ink-400"
          >
            <tr>
              <th class="px-4 py-3 font-medium">Ramal</th>
              <th class="px-4 py-3 font-medium">Data/hora</th>
              <th class="px-4 py-3 font-medium">Tipo</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-ink-100 dark:divide-ink-800">
            <tr v-if="!loading && rows.length === 0">
              <td colspan="3" class="px-4 py-8 text-center text-ink-500">
                Nenhuma batida no período.
              </td>
            </tr>
            <tr v-for="row in rows" :key="row.id">
              <td class="px-4 py-3 font-medium text-ink-900 dark:text-ink-50">
                {{ row.extension }}
              </td>
              <td class="px-4 py-3">{{ formatDateTime(row.createdAt) }}</td>
              <td class="px-4 py-3">
                <span
                  class="rounded px-2 py-0.5 text-xs font-medium"
                  :class="codeClass(row.code)"
                >
                  {{ row.codeLabel }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        v-if="total > 0"
        :page="page"
        :total-pages="totalPages"
        :total="total"
        :limit="PAGE_SIZE"
        :loading="loading"
        @prev="onPrevPage"
        @next="onNextPage"
      />
    </section>
  </div>
</template>
