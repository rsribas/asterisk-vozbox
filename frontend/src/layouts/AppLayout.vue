<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppSidebar from '@/components/AppSidebar.vue'
import IconMoon from '@/components/icons/IconMoon.vue'
import IconPanelLeft from '@/components/icons/IconPanelLeft.vue'
import IconPanelRight from '@/components/icons/IconPanelRight.vue'
import IconSun from '@/components/icons/IconSun.vue'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const ui = useUiStore()
const mobileOpen = ref(false)

const pageTitle = computed(() => (route.meta.title as string) || 'VozBox')

watch(
  () => route.fullPath,
  () => {
    mobileOpen.value = false
  }
)
</script>

<template>
  <div class="flex min-h-screen bg-ink-50 transition-colors dark:bg-ink-950">
    <!-- Desktop sidebar -->
    <div class="hidden md:block">
      <div class="sticky top-0 h-screen">
        <AppSidebar />
      </div>
    </div>

    <!-- Mobile drawer -->
    <div v-if="mobileOpen" class="fixed inset-0 z-40 md:hidden">
      <button
        class="absolute inset-0 bg-ink-950/50"
        type="button"
        aria-label="Fechar menu"
        @click="mobileOpen = false"
      />
      <div class="relative z-10 h-full w-64 shadow-xl">
        <AppSidebar force-expanded />
      </div>
    </div>

    <div class="flex min-w-0 flex-1 flex-col">
      <header
        class="sticky top-0 z-20 flex items-center gap-2 border-b border-ink-200 bg-white/90 px-4 py-3 backdrop-blur transition-colors dark:border-ink-800 dark:bg-ink-900/90 md:gap-3 md:px-8"
      >
        <button
          class="btn-ghost border border-ink-200 dark:border-ink-700 md:hidden"
          type="button"
          aria-label="Abrir menu"
          @click="mobileOpen = true"
        >
          Menu
        </button>

        <button
          class="btn-ghost inline-flex h-10 w-10 shrink-0 items-center justify-center border border-ink-200 p-0 dark:border-ink-700"
          type="button"
          :aria-label="ui.sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'"
          :title="ui.sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'"
          @click="ui.toggleSidebar()"
        >
          <IconPanelRight v-if="ui.sidebarCollapsed" />
          <IconPanelLeft v-else />
        </button>

        <h1 class="min-w-0 flex-1 truncate text-lg font-semibold text-ink-900 dark:text-ink-50">
          {{ pageTitle }}
        </h1>

        <button
          class="btn-ghost inline-flex h-10 w-10 shrink-0 items-center justify-center border border-ink-200 p-0 dark:border-ink-700"
          type="button"
          :aria-label="ui.isDark ? 'Usar tema claro' : 'Usar tema escuro'"
          :title="ui.isDark ? 'Tema claro' : 'Tema escuro'"
          @click="ui.toggleTheme()"
        >
          <IconSun v-if="ui.isDark" />
          <IconMoon v-else />
        </button>
      </header>

      <main class="flex-1 px-4 py-6 md:px-8">
        <RouterView />
      </main>
    </div>
  </div>
</template>
