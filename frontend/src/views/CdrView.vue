<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import CdrFilters, { type CdrFilterModel } from '@/components/CdrFilters.vue'
import CdrTable from '@/components/CdrTable.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import { fetchCdrList } from '@/services/cdrService'
import type { CdrRecord } from '@/types/api'
import { todayInputValue } from '@/utils/format'

const PAGE_SIZE = 20

const loading = ref(false)
const error = ref<string | null>(null)
const rows = ref<CdrRecord[]>([])
const page = ref(1)
const total = ref(0)
const totalPages = ref(0)

const filters = reactive<CdrFilterModel>({
  dataInicio: todayInputValue(),
  dataFim: todayInputValue(),
  src: '',
  dst: '',
  disposition: '',
  accountcode: '',
})

async function loadCdr(resetPage = false) {
  if (resetPage) page.value = 1

  loading.value = true
  error.value = null

  try {
    const result = await fetchCdrList({
      dataInicio: filters.dataInicio || undefined,
      dataFim: filters.dataFim || undefined,
      src: filters.src || undefined,
      dst: filters.dst || undefined,
      disposition: filters.disposition || undefined,
      accountcode: filters.accountcode || undefined,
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
      'Falha ao consultar o CDR'
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  filters.dataInicio = todayInputValue()
  filters.dataFim = todayInputValue()
  filters.src = ''
  filters.dst = ''
  filters.disposition = ''
  filters.accountcode = ''
  void loadCdr(true)
}

function prevPage() {
  if (page.value <= 1) return
  page.value -= 1
  void loadCdr()
}

function nextPage() {
  if (page.value >= totalPages.value) return
  page.value += 1
  void loadCdr()
}

onMounted(() => loadCdr(true))
</script>

<template>
  <div class="space-y-6">
    <CdrFilters
      v-model="filters"
      :loading="loading"
      @submit="loadCdr(true)"
      @reset="resetFilters"
    />

    <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300" role="alert">
      {{ error }}
    </p>

    <CdrTable :rows="rows" :loading="loading">
      <PaginationBar
        :page="page"
        :total-pages="totalPages"
        :total="total"
        :limit="PAGE_SIZE"
        :loading="loading"
        @prev="prevPage"
        @next="nextPage"
      />
    </CdrTable>
  </div>
</template>
