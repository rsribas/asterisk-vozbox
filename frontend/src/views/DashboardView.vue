<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import KpiCard from '@/components/KpiCard.vue'
import { fetchDashboardMetrics } from '@/services/cdrService'
import type { DashboardMetrics } from '@/types/api'
import { formatDuration, formatNumber, todayInputValue } from '@/utils/format'

const loading = ref(false)
const error = ref<string | null>(null)
const metrics = ref<DashboardMetrics | null>(null)

const filters = reactive({
  dataInicio: todayInputValue(),
  dataFim: todayInputValue(),
})

const taxaAtendimento = computed(() => {
  if (!metrics.value || metrics.value.totalChamadas === 0) return '—'
  const taxa = (metrics.value.chamadasAtendidas / metrics.value.totalChamadas) * 100
  return `${taxa.toFixed(1)}%`
})

async function loadMetrics() {
  loading.value = true
  error.value = null
  try {
    metrics.value = await fetchDashboardMetrics({
      dataInicio: filters.dataInicio || undefined,
      dataFim: filters.dataFim || undefined,
    })
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Não foi possível carregar as métricas'
  } finally {
    loading.value = false
  }
}

onMounted(loadMetrics)
</script>

<template>
  <div class="space-y-6">
    <form
      class="flex flex-col gap-3 panel p-4 sm:flex-row sm:items-end"
      @submit.prevent="loadMetrics"
    >
      <div class="flex-1">
        <label class="label-field" for="dashInicio">Data início</label>
        <input id="dashInicio" v-model="filters.dataInicio" class="input-field" type="date" />
      </div>
      <div class="flex-1">
        <label class="label-field" for="dashFim">Data fim</label>
        <input id="dashFim" v-model="filters.dataFim" class="input-field" type="date" />
      </div>
      <button class="btn-primary sm:mb-0.5" type="submit" :disabled="loading">
        {{ loading ? 'Atualizando...' : 'Atualizar' }}
      </button>
    </form>

    <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300" role="alert">
      {{ error }}
    </p>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        title="Total de chamadas"
        :value="formatNumber(metrics?.totalChamadas ?? 0)"
        :hint="loading ? 'Carregando...' : 'No período selecionado'"
        accent="ink"
      />
      <KpiCard
        title="Atendidas"
        :value="formatNumber(metrics?.chamadasAtendidas ?? 0)"
        :hint="`Taxa: ${taxaAtendimento}`"
        accent="brand"
      />
      <KpiCard
        title="Não atendidas"
        :value="formatNumber(metrics?.chamadasNaoAtendidas ?? 0)"
        hint="NO ANSWER, BUSY, FAILED..."
        accent="amber"
      />
      <KpiCard
        title="Tempo médio de conversa"
        :value="formatDuration(metrics?.tempoMedioConversacao ?? 0)"
        hint="Média de billsec (ANSWERED)"
        accent="sky"
      />
    </div>
  </div>
</template>
