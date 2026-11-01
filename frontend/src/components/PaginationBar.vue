<script setup lang="ts">
const props = defineProps<{
  page: number
  totalPages: number
  total: number
  limit: number
  loading?: boolean
}>()

const emit = defineEmits<{
  prev: []
  next: []
}>()

const from = () => {
  if (props.total === 0) return 0
  return (props.page - 1) * props.limit + 1
}

const to = () => Math.min(props.page * props.limit, props.total)
</script>

<template>
  <div class="flex flex-col gap-3 border-t border-ink-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
    <p class="text-sm text-ink-500">
      {{ from() }}–{{ to() }} de {{ total }} registro(s)
    </p>
    <div class="flex items-center gap-2">
      <button
        class="btn-ghost border border-ink-200 dark:border-ink-700"
        type="button"
        :disabled="loading || page <= 1"
        @click="emit('prev')"
      >
        Anterior
      </button>
      <span class="min-w-[5rem] text-center text-sm text-ink-600">
        {{ page }} / {{ totalPages || 1 }}
      </span>
      <button
        class="btn-ghost border border-ink-200 dark:border-ink-700"
        type="button"
        :disabled="loading || page >= totalPages || totalPages === 0"
        @click="emit('next')"
      >
        Próxima
      </button>
    </div>
  </div>
</template>
