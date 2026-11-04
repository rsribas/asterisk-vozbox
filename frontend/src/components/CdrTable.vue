<script setup lang="ts">
import type { CdrRecord } from '@/types/api'
import {
  accountcodeLabel,
  dispositionStyle,
  extractRamalFromClid,
  formatDateTime,
  formatDuration,
} from '@/utils/format'

defineProps<{
  rows: CdrRecord[]
  loading?: boolean
}>()
</script>

<template>
  <div class="overflow-hidden panel">
    <div class="overflow-x-auto">
      <table class="min-w-full text-left text-sm">
        <thead class="bg-ink-50 text-xs uppercase tracking-wide text-ink-500 dark:bg-ink-950 dark:text-ink-400">
          <tr>
            <th class="px-4 py-3 font-semibold">Data/Hora</th>
            <th class="px-4 py-3 font-semibold">Origem</th>
            <th class="px-4 py-3 font-semibold">Destino</th>
            <th class="px-4 py-3 font-semibold">Accountcode</th>
            <th class="px-4 py-3 font-semibold">Status</th>
            <th class="px-4 py-3 font-semibold">Duração</th>
            <th class="px-4 py-3 font-semibold">Conversa</th>
            <th class="px-4 py-3 font-semibold">Caller ID</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="8" class="px-4 py-10 text-center text-ink-500">Carregando CDR...</td>
          </tr>
          <tr v-else-if="rows.length === 0">
            <td colspan="8" class="px-4 py-10 text-center text-ink-500">
              Nenhum registro encontrado para os filtros informados.
            </td>
          </tr>
          <tr
            v-for="row in rows"
            v-else
            :key="`${row.uniqueid}-${row.calldate}`"
            class="border-t border-ink-100 text-ink-800 hover:bg-brand-50/40 dark:border-ink-800 dark:text-ink-100 dark:hover:bg-brand-950/40"
          >
            <td class="whitespace-nowrap px-4 py-3">{{ formatDateTime(row.calldate) }}</td>
            <td class="px-4 py-3 font-medium">
              {{ extractRamalFromClid(row.clid) || row.src || '—' }}
            </td>
            <td class="px-4 py-3">{{ row.dst || '—' }}</td>
            <td class="px-4 py-3">
              <span
                class="inline-flex rounded px-2 py-0.5 text-xs font-semibold bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200"
                :title="row.accountcode || undefined"
              >
                {{ accountcodeLabel(row.accountcode) }}
              </span>
            </td>
            <td class="px-4 py-3">
              <span
                class="inline-flex rounded px-2 py-0.5 text-xs font-semibold"
                :class="dispositionStyle(row.disposition).className"
              >
                {{ dispositionStyle(row.disposition).label }}
              </span>
            </td>
            <td class="px-4 py-3 tabular-nums">{{ formatDuration(row.duration) }}</td>
            <td class="px-4 py-3 tabular-nums">{{ formatDuration(row.billsec) }}</td>
            <td class="max-w-[14rem] truncate px-4 py-3 text-ink-500" :title="row.clid">
              {{ row.clid || '—' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <slot />
  </div>
</template>
