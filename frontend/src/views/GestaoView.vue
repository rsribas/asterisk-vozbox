<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import FolhaPontoPanel from '@/components/FolhaPontoPanel.vue'
import KpiCard from '@/components/KpiCard.vue'
import { fetchGestaoIndicadores, fetchGestaoRamais } from '@/services/cdrService'
import type { GestaoIndicadoresResponse, GestaoMetricValue } from '@/types/api'
import { formatDateTime, formatDuration, formatNumber, todayInputValue } from '@/utils/format'

type GestaoTab = 'indicadores' | 'folha-ponto'

const activeTab = ref<GestaoTab>('indicadores')

type HelpItem = {
  id: string
  title: string
  group: string
  summary: string
  formula: string
  available: boolean
}

const HELP_ITEMS: HelpItem[] = [
  {
    id: 'tma',
    title: 'TMA — Tempo Médio de Atendimento',
    group: 'Produtividade',
    summary:
      'Duração média da conversa nas chamadas que foram atendidas. Indica quanto tempo o operador permanece falando com o cliente.',
    formula: 'AVG(billsec) das ligações com disposition = ANSWERED',
    available: true,
  },
  {
    id: 'tme',
    title: 'TME — Tempo Médio de Espera',
    group: 'Produtividade',
    summary:
      'Tempo médio de toque/espera até a chamada ser atendida. No discador outbound, representa o intervalo entre o início da discagem e o início da conversa.',
    formula: 'AVG(duration − billsec) nas ligações ANSWERED',
    available: true,
  },
  {
    id: 'ocupacao',
    title: 'Taxa de ocupação',
    group: 'Produtividade',
    summary:
      'Percentual do tempo em que o ramal esteve em conversa, em relação à jornada observada no dia (da 1ª à última chamada). Sem login/logout de agente no CDR, a jornada é estimada pelas próprias ligações.',
    formula: 'SUM(billsec) ÷ jornada (1ª → última chamada) × 100',
    available: true,
  },
  {
    id: 'idle',
    title: 'Idle time (ociosidade)',
    group: 'Produtividade',
    summary:
      'Tempo em que o ramal não estava em conversa dentro da jornada observada. É o complemento da taxa de ocupação.',
    formula: 'jornada − SUM(billsec)  (e o % equivalente sobre a jornada)',
    available: true,
  },
  {
    id: 'cph',
    title: 'CPH — Chamadas por Hora',
    group: 'Produtividade',
    summary:
      'Quantidade média de chamadas (tentativas) por hora de jornada observada. Ajuda a comparar ritmo de discagem entre ramais.',
    formula: 'total de chamadas ÷ horas entre a 1ª e a última chamada do dia',
    available: true,
  },
  {
    id: 'fcr',
    title: 'FCR — Resolução no Primeiro Contato',
    group: 'Qualidade',
    summary:
      'Percentual de casos resolvidos na primeira chamada, sem retorno. Exige tipificação/código de resolução no CRM — não está disponível no CDR Asterisk.',
    formula: 'N/D neste sistema (sem campo de resolução no CDR)',
    available: false,
  },
  {
    id: 'sla',
    title: 'Nível de serviço (SLA)',
    group: 'Qualidade',
    summary:
      'Percentual de chamadas atendidas cujo tempo de toque ficou dentro do limite configurado (campo SLA em segundos, padrão 20s). É um proxy de SLA adaptado ao discador outbound.',
    formula: '% das ANSWERED com (duration − billsec) ≤ limiar de SLA',
    available: true,
  },
  {
    id: 'abandono',
    title: 'Taxa de abandono',
    group: 'Qualidade',
    summary:
      'Percentual de ligações que não foram atendidas (NO ANSWER). No outbound funciona como proxy de não completada / abandono de toque.',
    formula: 'chamadas NO ANSWER ÷ total de chamadas × 100',
    available: true,
  },
  {
    id: 'nps',
    title: 'NPS — Net Promoter Score',
    group: 'Qualidade',
    summary:
      'Índice de satisfação/fidelidade obtido por pesquisa pós-atendimento. Não há score de NPS gravado no CDR.',
    formula: 'N/D neste sistema (exige pesquisa externa)',
    available: false,
  },
  {
    id: 'conversao',
    title: 'Taxa de conversão',
    group: 'Conversão',
    summary:
      'Percentual de chamadas que geraram venda, agendamento ou fechamento. Depende de tipificação de resultado comercial — inexistente no CDR puro.',
    formula: 'N/D neste sistema (exige CRM / resultado de campanha)',
    available: false,
  },
  {
    id: 'contactabilidade',
    title: 'Taxa de contacto útil (Contactabilidade)',
    group: 'Conversão',
    summary:
      'Percentual de tentativas em que alguém atendeu no destino. É a melhor aproximação de “contacto útil” disponível só com o CDR.',
    formula: 'chamadas ANSWERED ÷ total de chamadas × 100',
    available: true,
  },
  {
    id: 'recusa',
    title: 'Taxa de recusa',
    group: 'Conversão',
    summary:
      'Clientes que recusaram a abordagem ou pediram para não ser contactados novamente. BUSY no Asterisk não equivale a recusa comercial; sem tipificação o indicador fica N/D.',
    formula: 'N/D neste sistema (exige tipificação de recusa)',
    available: false,
  },
]

const loadingRamais = ref(false)
const loading = ref(false)
const error = ref<string | null>(null)
const ramais = ref<string[]>([])
const report = ref<GestaoIndicadoresResponse | null>(null)
const helpOpen = ref(false)
const helpExpanded = ref<string | null>('tma')

const filters = reactive({
  data: todayInputValue(),
  ramal: '',
  slaSegundos: 20,
})

function toggleHelp() {
  helpOpen.value = !helpOpen.value
}

function toggleHelpItem(id: string) {
  helpExpanded.value = helpExpanded.value === id ? null : id
}

function formatMetric(m: GestaoMetricValue): string {
  if (!m.available || m.value === null) return 'N/D'
  switch (m.unit) {
    case 'seconds':
      return formatDuration(Math.round(m.value))
    case 'percent':
      return `${m.value.toFixed(1)}%`
    case 'rate':
      return m.value.toFixed(2)
    case 'score':
      return m.value.toFixed(1)
    default:
      return formatNumber(m.value)
  }
}

function formatJornada(seconds: number): string {
  if (!seconds) return '—'
  return formatDuration(seconds)
}

async function loadRamais() {
  loadingRamais.value = true
  error.value = null
  try {
    ramais.value = await fetchGestaoRamais(filters.data)
    if (filters.ramal && !ramais.value.includes(filters.ramal)) {
      filters.ramal = ''
      report.value = null
    }
    if (!filters.ramal && ramais.value.length === 1) {
      filters.ramal = ramais.value[0]
    }
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao listar ramais do dia'
    ramais.value = []
  } finally {
    loadingRamais.value = false
  }
}

async function loadIndicadores() {
  if (!filters.ramal || !filters.data) {
    report.value = null
    return
  }

  loading.value = true
  error.value = null
  try {
    report.value = await fetchGestaoIndicadores({
      ramal: filters.ramal,
      data: filters.data,
      slaSegundos: filters.slaSegundos,
    })
  } catch (err) {
    report.value = null
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao calcular indicadores'
  } finally {
    loading.value = false
  }
}

async function onSubmit() {
  await loadIndicadores()
}

watch(
  () => filters.data,
  async () => {
    await loadRamais()
  }
)

onMounted(async () => {
  await loadRamais()
  if (filters.ramal) await loadIndicadores()
})
</script>

<template>
  <div class="space-y-6">
    <div
      class="flex flex-wrap gap-1 border-b border-ink-200 dark:border-ink-700"
      role="tablist"
      aria-label="Seções de gestão"
    >
      <button
        type="button"
        role="tab"
        class="px-4 py-2 text-sm font-medium transition"
        :class="
          activeTab === 'indicadores'
            ? 'border-b-2 border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300'
            : 'text-ink-500 hover:text-ink-800 dark:hover:text-ink-200'
        "
        :aria-selected="activeTab === 'indicadores'"
        @click="activeTab = 'indicadores'"
      >
        Indicadores
      </button>
      <button
        type="button"
        role="tab"
        class="px-4 py-2 text-sm font-medium transition"
        :class="
          activeTab === 'folha-ponto'
            ? 'border-b-2 border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300'
            : 'text-ink-500 hover:text-ink-800 dark:hover:text-ink-200'
        "
        :aria-selected="activeTab === 'folha-ponto'"
        @click="activeTab = 'folha-ponto'"
      >
        Folha de Ponto
      </button>
    </div>

    <FolhaPontoPanel v-if="activeTab === 'folha-ponto'" />

    <template v-else>
    <div class="flex flex-wrap items-start justify-between gap-3">
      <p class="max-w-3xl text-sm text-ink-600 dark:text-ink-300">
        Indicadores de gestão por ramal e dia — somente
        <span class="font-medium">accountcode 2.01</span>. Métricas sem suporte no CDR aparecem como
        N/D.
      </p>
      <button
        class="btn-ghost border border-ink-200 dark:border-ink-700"
        type="button"
        :aria-expanded="helpOpen"
        @click="toggleHelp"
      >
        {{ helpOpen ? 'Fechar Help' : 'Help — KPIs' }}
      </button>
    </div>

    <section v-if="helpOpen" class="panel overflow-hidden" aria-label="Ajuda dos indicadores">
      <div class="border-b border-ink-100 px-4 py-3 dark:border-ink-800">
        <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">
          Help — o que significa cada indicador
        </h2>
        <p class="mt-1 text-sm text-ink-500">
          Escopo: ligações com accountcode 2.01, filtradas por ramal (Caller ID entre aspas) e dia
          selecionado. A jornada observada vai da 1ª à última chamada do ramal naquele dia.
        </p>
      </div>

      <ul class="divide-y divide-ink-100 dark:divide-ink-800">
        <li v-for="item in HELP_ITEMS" :key="item.id">
          <button
            type="button"
            class="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition hover:bg-ink-50 dark:hover:bg-white/5"
            :aria-expanded="helpExpanded === item.id"
            @click="toggleHelpItem(item.id)"
          >
            <span class="min-w-0">
              <span class="block text-sm font-semibold text-ink-900 dark:text-ink-50">
                {{ item.title }}
              </span>
              <span class="mt-0.5 block text-xs text-ink-500">
                {{ item.group }}
                ·
                <span :class="item.available ? 'text-brand-700 dark:text-brand-300' : 'text-amber-700 dark:text-amber-300'">
                  {{ item.available ? 'Disponível no CDR' : 'N/D no CDR' }}
                </span>
              </span>
            </span>
            <span class="shrink-0 text-ink-400">{{ helpExpanded === item.id ? '−' : '+' }}</span>
          </button>
          <div v-if="helpExpanded === item.id" class="space-y-2 px-4 pb-4 text-sm text-ink-600 dark:text-ink-300">
            <p>{{ item.summary }}</p>
            <p class="rounded-md bg-ink-50 px-3 py-2 font-mono text-xs text-ink-700 dark:bg-ink-950 dark:text-ink-200">
              {{ item.formula }}
            </p>
          </div>
        </li>
      </ul>
    </section>

    <form class="panel grid gap-4 p-5 md:grid-cols-4" @submit.prevent="onSubmit">
      <div>
        <label class="label-field" for="gestaoData">Dia</label>
        <input id="gestaoData" v-model="filters.data" class="input-field" type="date" required />
      </div>
      <div>
        <label class="label-field" for="gestaoRamal">Ramal</label>
        <select
          id="gestaoRamal"
          v-model="filters.ramal"
          class="input-field"
          required
          :disabled="loadingRamais || ramais.length === 0"
        >
          <option value="" disabled>
            {{ loadingRamais ? 'Carregando...' : ramais.length ? 'Selecione' : 'Nenhum ramal no dia' }}
          </option>
          <option v-for="r in ramais" :key="r" :value="r">{{ r }}</option>
        </select>
      </div>
      <div>
        <label class="label-field" for="gestaoSla">SLA (segundos)</label>
        <input
          id="gestaoSla"
          v-model.number="filters.slaSegundos"
          class="input-field"
          type="number"
          min="1"
          max="300"
        />
      </div>
      <div class="flex items-end">
        <button class="btn-primary w-full" type="submit" :disabled="loading || !filters.ramal">
          {{ loading ? 'Calculando...' : 'Consultar' }}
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

    <template v-if="report">
      <section class="panel grid gap-3 p-4 text-sm text-ink-600 dark:text-ink-300 sm:grid-cols-2 lg:grid-cols-4">
        <p>
          <span class="text-ink-500">Total</span>
          <span class="ml-2 font-semibold text-ink-900 dark:text-ink-50">{{
            formatNumber(report.totais.totalChamadas)
          }}</span>
        </p>
        <p>
          <span class="text-ink-500">Atendidas</span>
          <span class="ml-2 font-semibold text-ink-900 dark:text-ink-50">{{
            formatNumber(report.totais.atendidas)
          }}</span>
        </p>
        <p>
          <span class="text-ink-500">Jornada observada</span>
          <span class="ml-2 font-semibold text-ink-900 dark:text-ink-50">{{
            formatJornada(report.totais.jornadaSegundos)
          }}</span>
        </p>
        <p>
          <span class="text-ink-500">1ª → última</span>
          <span class="ml-2 font-semibold text-ink-900 dark:text-ink-50">
            {{ formatDateTime(report.totais.primeiraChamada) }}
            →
            {{ formatDateTime(report.totais.ultimaChamada) }}
          </span>
        </p>
      </section>

      <section class="space-y-3">
        <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">
          Produtividade e eficiência
        </h2>
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard
            title="TMA"
            :value="formatMetric(report.produtividade.tma)"
            :hint="report.produtividade.tma.note"
            accent="brand"
          />
          <KpiCard
            title="TME"
            :value="formatMetric(report.produtividade.tme)"
            :hint="report.produtividade.tme.note"
            accent="sky"
          />
          <KpiCard
            title="Taxa de ocupação"
            :value="formatMetric(report.produtividade.taxaOcupacao)"
            :hint="report.produtividade.taxaOcupacao.note"
            accent="amber"
          />
          <KpiCard
            title="Idle time (ociosidade)"
            :value="formatMetric(report.produtividade.tempoOciosidade)"
            :hint="report.produtividade.tempoOciosidade.note"
            accent="ink"
          />
          <KpiCard
            title="CPH"
            :value="formatMetric(report.produtividade.cph)"
            :hint="report.produtividade.cph.note"
            accent="brand"
          />
        </div>
      </section>

      <section class="space-y-3">
        <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">
          Qualidade e satisfação
        </h2>
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="FCR"
            :value="formatMetric(report.qualidade.fcr)"
            :hint="report.qualidade.fcr.note"
            accent="ink"
          />
          <KpiCard
            title="Nível de serviço (SLA)"
            :value="formatMetric(report.qualidade.sla)"
            :hint="report.qualidade.sla.note"
            accent="brand"
          />
          <KpiCard
            title="Taxa de abandono"
            :value="formatMetric(report.qualidade.taxaAbandono)"
            :hint="report.qualidade.taxaAbandono.note"
            accent="amber"
          />
          <KpiCard
            title="NPS"
            :value="formatMetric(report.qualidade.nps)"
            :hint="report.qualidade.nps.note"
            accent="sky"
          />
        </div>
      </section>

      <section class="space-y-3">
        <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">
          Conversão e resultados
        </h2>
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard
            title="Taxa de conversão"
            :value="formatMetric(report.conversao.taxaConversao)"
            :hint="report.conversao.taxaConversao.note"
            accent="ink"
          />
          <KpiCard
            title="Contactabilidade"
            :value="formatMetric(report.conversao.contactabilidade)"
            :hint="report.conversao.contactabilidade.note"
            accent="brand"
          />
          <KpiCard
            title="Taxa de recusa"
            :value="formatMetric(report.conversao.taxaRecusa)"
            :hint="report.conversao.taxaRecusa.note"
            accent="amber"
          />
        </div>
      </section>
    </template>
    </template>
  </div>
</template>
