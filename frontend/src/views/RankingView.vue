<script setup lang="ts">
import { Bar } from 'vue-chartjs'
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from 'chart.js'
import { computed, onMounted, reactive, ref } from 'vue'
import { fetchRankingRamais } from '@/services/cdrService'
import { useUiStore } from '@/stores/ui'
import type { RankingRamalItem } from '@/types/api'
import { formatNumber, todayInputValue } from '@/utils/format'

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

const ui = useUiStore()
const loading = ref(false)
const error = ref<string | null>(null)
const items = ref<RankingRamalItem[]>([])
const totalLigacoes = ref(0)
const accountcode = ref('2.01')

const filters = reactive({
  dataInicio: todayInputValue(),
  dataFim: todayInputValue(),
})

const chartData = computed(() => ({
  labels: items.value.map((item) => item.ramal),
  datasets: [
    {
      label: 'Ligações',
      data: items.value.map((item) => item.total),
      backgroundColor: ui.isDark ? 'rgba(116, 201, 184, 0.85)' : 'rgba(43, 143, 124, 0.85)',
      borderColor: ui.isDark ? 'rgba(170, 224, 212, 1)' : 'rgba(33, 115, 102, 1)',
      borderWidth: 1,
      borderRadius: 4,
      maxBarThickness: 48,
    },
  ],
}))

const chartOptions = computed(() => {
  const tick = ui.isDark ? '#a7b6c1' : '#617586'
  const title = ui.isDark ? '#e4e9ec' : '#373c44'
  const grid = ui.isDark ? 'rgba(228, 233, 236, 0.08)' : 'rgba(55, 60, 68, 0.08)'

  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: {
        display: true,
        text: `Ligações por ramal (accountcode ${accountcode.value})`,
        color: title,
        font: { size: 14, weight: 'bold' as const },
      },
      tooltip: {
        callbacks: {
          label: (ctx: { parsed: { y: number | null } }) =>
            `${formatNumber(ctx.parsed.y ?? 0)} ligação(ões)`,
        },
      },
    },
    scales: {
      x: {
        ticks: {
          maxRotation: 45,
          minRotation: 0,
          color: tick,
        },
        grid: { display: false },
      },
      y: {
        beginAtZero: true,
        ticks: {
          precision: 0,
          color: tick,
        },
        grid: { color: grid },
        title: {
          display: true,
          text: 'Quantidade de ligações',
          color: tick,
        },
      },
    },
  }
})

const chartHeight = computed(() => {
  // Mais ramais → gráfico um pouco mais alto para legibilidade
  const base = 360
  const extra = Math.max(0, items.value.length - 12) * 8
  return `${base + extra}px`
})

async function loadRanking() {
  loading.value = true
  error.value = null
  try {
    const result = await fetchRankingRamais({
      dataInicio: filters.dataInicio || undefined,
      dataFim: filters.dataFim || undefined,
    })
    items.value = result.data
    totalLigacoes.value = result.totalLigacoes
    accountcode.value = result.accountcode
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Não foi possível carregar o ranking'
    items.value = []
    totalLigacoes.value = 0
  } finally {
    loading.value = false
  }
}

onMounted(loadRanking)
</script>

<template>
  <div class="space-y-6">
    <form
      class="flex flex-col gap-3 panel p-4 sm:flex-row sm:items-end"
      @submit.prevent="loadRanking"
    >
      <div class="flex-1">
        <label class="label-field" for="rankInicio">Data início</label>
        <input id="rankInicio" v-model="filters.dataInicio" class="input-field" type="date" />
      </div>
      <div class="flex-1">
        <label class="label-field" for="rankFim">Data fim</label>
        <input id="rankFim" v-model="filters.dataFim" class="input-field" type="date" />
      </div>
      <button class="btn-primary sm:mb-0.5" type="submit" :disabled="loading">
        {{ loading ? 'Atualizando...' : 'Atualizar' }}
      </button>
    </form>

    <p class="text-sm text-ink-600 dark:text-ink-300">
      Agrupamento pelo ramal extraído do Caller ID (valor entre aspas), apenas quando
      <code class="rounded bg-ink-100 px-1.5 py-0.5 text-xs dark:bg-ink-800">accountcode = 2.01</code>.
      Padrão: dia atual.
    </p>

    <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300" role="alert">
      {{ error }}
    </p>

    <div class="grid gap-4 sm:grid-cols-2">
      <article class="panel p-5">
        <p class="text-sm font-medium text-ink-500 dark:text-ink-400">Total de ligações no período</p>
        <p class="mt-2 font-display text-3xl font-semibold text-ink-950 dark:text-ink-50">
          {{ formatNumber(totalLigacoes) }}
        </p>
      </article>
      <article class="panel p-5">
        <p class="text-sm font-medium text-ink-500 dark:text-ink-400">Ramais no ranking</p>
        <p class="mt-2 font-display text-3xl font-semibold text-ink-950 dark:text-ink-50">
          {{ formatNumber(items.length) }}
        </p>
      </article>
    </div>

    <section class="panel p-4 md:p-6">
      <div v-if="loading" class="flex h-[360px] items-center justify-center text-sm text-ink-500">
        Carregando gráfico...
      </div>
      <div
        v-else-if="items.length === 0"
        class="flex h-[360px] items-center justify-center text-sm text-ink-500"
      >
        Nenhuma ligação encontrada para o período com accountcode 2.01.
      </div>
      <div v-else class="w-full overflow-x-auto">
        <div class="min-w-[480px]" :style="{ height: chartHeight }">
          <Bar :data="chartData" :options="chartOptions" />
        </div>
      </div>
    </section>
  </div>
</template>
