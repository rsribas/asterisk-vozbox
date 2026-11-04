<script setup lang="ts">
import { RouterLink } from 'vue-router'

defineProps<{
  title: string
  value: string
  hint?: string
  accent?: 'brand' | 'amber' | 'ink' | 'sky'
  /** Se informado, o card vira um link navegável */
  to?: string
}>()
</script>

<template>
  <component
    :is="to ? RouterLink : 'article'"
    :to="to || undefined"
    class="panel block p-5"
    :class="{
      'border-l-4 border-l-brand-600': accent === 'brand' || !accent,
      'border-l-4 border-l-amber-500': accent === 'amber',
      'border-l-4 border-l-ink-500 dark:border-l-ink-300': accent === 'ink',
      'border-l-4 border-l-sky-600': accent === 'sky',
      'transition hover:bg-brand-50/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:hover:bg-brand-950/30':
        Boolean(to),
    }"
  >
    <p class="text-sm font-medium text-ink-500 dark:text-ink-400">{{ title }}</p>
    <p class="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-950 dark:text-ink-50">
      {{ value }}
    </p>
    <p v-if="hint" class="mt-2 text-xs text-ink-400">{{ hint }}</p>
  </component>
</template>
