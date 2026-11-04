<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import KpiCard from '@/components/KpiCard.vue'
import { fetchDashboardMetrics } from '@/services/cdrService'
import { fetchRecords } from '@/services/recordService'
import { fetchTodos } from '@/services/todoService'
import type { DashboardMetrics } from '@/types/api'
import { formatDuration, formatNumber, todayInputValue } from '@/utils/format'

const loading = ref(false)
const pendingLoading = ref(false)
const error = ref<string | null>(null)
const pendingError = ref<string | null>(null)
const metrics = ref<DashboardMetrics | null>(null)
const pendingTodos = ref(0)
const pendingMonitoria = ref(0)

const filters = reactive({
  dataInicio: todayInputValue(),
  dataFim: todayInputValue(),
})

const taxaAtendimento = computed(() => {
  if (!metrics.value || metrics.value.totalChamadas === 0) return '—'
  const taxa = (metrics.value.chamadasAtendidas / metrics.value.totalChamadas) * 100
  return `${taxa.toFixed(1)}%`
})

async function loadPendingBoxes() {
  pendingLoading.value = true
  pendingError.value = null
  try {
    const [todos, records] = await Promise.all([
      fetchTodos(false),
      fetchRecords({ status: 1, limit: 1, offset: 0 }),
    ])
    pendingTodos.value = todos.length
    pendingMonitoria.value = records.pagination.total
  } catch (err) {
    pendingError.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Não foi possível carregar as pendências'
  } finally {
    pendingLoading.value = false
  }
}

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

onMounted(() => {
  void loadMetrics()
  void loadPendingBoxes()
})
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-3">
      <div class="flex items-end justify-between gap-3">
        <div>
          <h2 class="font-display text-lg font-semibold text-ink-900 dark:text-ink-50">
            Pendências
          </h2>
          <p class="text-sm text-ink-500">Lembretes do usuário logado e monitorias em aberto</p>
        </div>
        <button
          class="btn-ghost border border-ink-200 text-sm dark:border-ink-700"
          type="button"
          :disabled="pendingLoading"
          @click="loadPendingBoxes"
        >
          {{ pendingLoading ? 'Atualizando...' : 'Atualizar pendências' }}
        </button>
      </div>

      <p
        v-if="pendingError"
        class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
        role="alert"
      >
        {{ pendingError }}
      </p>

      <div class="grid gap-4 sm:grid-cols-2">
        <KpiCard
          title="Lembretes pendentes"
          :value="pendingLoading ? '…' : formatNumber(pendingTodos)"
          hint="Seus lembretes ainda não concluídos"
          accent="amber"
          to="/todos?filter=pending"
        />
        <KpiCard
          title="Monitoria pendente"
          :value="pendingLoading ? '…' : formatNumber(pendingMonitoria)"
          hint="Registros aguardando conclusão"
          accent="sky"
          to="/registros?status=1"
        />
      </div>
    </section>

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

    <p
      v-if="error"
      class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
      role="alert"
    >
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
