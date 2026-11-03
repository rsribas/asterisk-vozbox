<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import IconPanelLeft from '@/components/icons/IconPanelLeft.vue'
import IconPanelRight from '@/components/icons/IconPanelRight.vue'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'

type NavChild = {
  name: string
  label: string
  short: string
  to: string
}

type NavItem = {
  name: string
  label: string
  short: string
  to?: string
  children?: NavChild[]
}

const props = defineProps<{
  /** Força modo expandido (drawer mobile) */
  forceExpanded?: boolean
}>()

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()

const settingsOpen = ref(false)

const navItems = computed<NavItem[]>(() => {
  const items: NavItem[] = [
    { name: 'dashboard', label: 'Dashboard', short: 'Db', to: '/dashboard' },
    { name: 'cdr', label: 'Consulta CDR', short: 'CDR', to: '/cdr' },
    { name: 'ranking', label: 'Ranking', short: 'Rk', to: '/ranking' },
    { name: 'gestao', label: 'Gestão', short: 'Ge', to: '/gestao' },
    { name: 'recordings', label: 'Gravações', short: 'Gr', to: '/gravacoes' },
    { name: 'records', label: 'Monitoria', short: 'Mo', to: '/registros' },
    { name: 'docs', label: 'Documentos', short: 'Dc', to: '/documentos' },
    { name: 'todos', label: 'Lembretes', short: 'Lm', to: '/todos' },
  ]

  if (auth.isAdmin) {
    items.push({
      name: 'settings',
      label: 'Configurações',
      short: 'Cg',
      children: [
        {
          name: 'settings-users',
          label: 'Usuários',
          short: 'Us',
          to: '/configuracoes/usuarios',
        },
        {
          name: 'settings-storage',
          label: 'S3 / Armazenamento',
          short: 'S3',
          to: '/configuracoes/armazenamento',
        },
      ],
    })
  }

  return items
})

const activeName = computed(() => String(route.name || ''))
const isCollapsed = computed(() => Boolean(ui.sidebarCollapsed && !props.forceExpanded))

const isSettingsRoute = computed(
  () => activeName.value === 'settings-users' || activeName.value === 'settings-storage'
)

watch(
  isSettingsRoute,
  (value) => {
    if (value) settingsOpen.value = true
  },
  { immediate: true }
)

function isItemActive(item: NavItem): boolean {
  if (item.children?.length) {
    return item.children.some((child) => child.name === activeName.value)
  }
  return item.name === activeName.value
}

function toggleSettings() {
  if (isCollapsed.value) {
    // No modo colapsado, vai direto para o primeiro submenu
    void router.push('/configuracoes/usuarios')
    return
  }
  settingsOpen.value = !settingsOpen.value
}

async function logout() {
  auth.logout()
  await router.push({ name: 'login' })
}
</script>

<template>
  <aside
    class="flex h-full flex-col border-r border-ink-800 bg-ink-950 text-ink-100 transition-[width] duration-200"
    :class="isCollapsed ? 'w-[4.75rem]' : 'w-64'"
  >
    <div
      class="flex items-center border-b border-white/10"
      :class="isCollapsed ? 'justify-center px-2 py-5' : 'px-5 py-6'"
    >
      <div :class="isCollapsed ? 'text-center' : ''">
        <p
          class="font-display font-semibold tracking-tight text-white"
          :class="isCollapsed ? 'text-lg' : 'text-2xl'"
        >
          {{ isCollapsed ? 'VB' : 'VozBox' }}
        </p>
        <p v-if="!isCollapsed" class="mt-1 text-xs uppercase tracking-[0.14em] text-brand-300">
          Telemarketing
        </p>
      </div>
    </div>

    <nav class="flex-1 space-y-1 overflow-y-auto px-2 py-4" aria-label="Principal">
      <template v-for="item in navItems" :key="item.name">
        <!-- Item simples -->
        <RouterLink
          v-if="item.to && !item.children"
          :to="item.to"
          :title="item.label"
          class="flex items-center rounded-md text-sm font-medium transition"
          :class="[
            isCollapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5',
            isItemActive(item)
              ? 'bg-brand-600 text-white'
              : 'text-ink-300 hover:bg-white/5 hover:text-white',
          ]"
        >
          <span v-if="!isCollapsed">{{ item.label }}</span>
          <span v-else class="text-xs font-semibold tracking-wide">{{ item.short }}</span>
        </RouterLink>

        <!-- Grupo com submenu (Configurações) -->
        <div v-else-if="item.children" class="space-y-1">
          <button
            type="button"
            class="flex w-full items-center rounded-md text-sm font-medium transition"
            :class="[
              isCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5',
              isItemActive(item)
                ? 'bg-white/10 text-white'
                : 'text-ink-300 hover:bg-white/5 hover:text-white',
            ]"
            :title="item.label"
            :aria-expanded="settingsOpen"
            @click="toggleSettings"
          >
            <span v-if="!isCollapsed">{{ item.label }}</span>
            <span v-else class="text-xs font-semibold tracking-wide">{{ item.short }}</span>
            <span
              v-if="!isCollapsed"
              class="text-xs text-ink-400 transition-transform"
              :class="settingsOpen ? 'rotate-90' : ''"
            >
              ›
            </span>
          </button>

          <div
            v-if="!isCollapsed && settingsOpen"
            class="ml-2 space-y-1 border-l border-white/10 pl-2"
          >
            <RouterLink
              v-for="child in item.children"
              :key="child.name"
              :to="child.to"
              :title="child.label"
              class="flex items-center rounded-md px-3 py-2 text-sm font-medium transition"
              :class="
                activeName === child.name
                  ? 'bg-brand-600 text-white'
                  : 'text-ink-400 hover:bg-white/5 hover:text-white'
              "
            >
              {{ child.label }}
            </RouterLink>
          </div>

          <!-- Atalhos no modo colapsado -->
          <div v-else-if="isCollapsed && settingsOpen" class="space-y-1">
            <RouterLink
              v-for="child in item.children"
              :key="child.name"
              :to="child.to"
              :title="child.label"
              class="flex items-center justify-center rounded-md px-2 py-2 text-xs font-semibold tracking-wide transition"
              :class="
                activeName === child.name
                  ? 'bg-brand-600 text-white'
                  : 'text-ink-400 hover:bg-white/5 hover:text-white'
              "
            >
              {{ child.short }}
            </RouterLink>
          </div>
        </div>
      </template>
    </nav>

    <div class="space-y-2 border-t border-white/10 px-2 py-4">
      <RouterLink
        v-if="!isCollapsed"
        to="/perfil"
        class="block truncate rounded-md px-2 py-1.5 transition hover:bg-white/5"
        :class="activeName === 'profile' ? 'bg-white/10' : ''"
        title="Meu perfil"
      >
        <p class="truncate text-sm font-semibold text-white">{{ auth.user?.name }}</p>
        <p class="truncate text-xs text-ink-400">{{ auth.user?.email }}</p>
        <p class="mt-1 text-xs text-brand-300">Meu perfil</p>
      </RouterLink>
      <RouterLink
        v-else
        to="/perfil"
        class="flex items-center justify-center rounded-md px-2 py-2 text-xs font-semibold tracking-wide transition"
        :class="
          activeName === 'profile'
            ? 'bg-brand-600 text-white'
            : 'text-ink-300 hover:bg-white/5 hover:text-white'
        "
        title="Meu perfil"
      >
        Pf
      </RouterLink>

      <button
        v-if="!forceExpanded"
        class="btn-ghost hidden w-full text-ink-300 hover:text-white md:inline-flex"
        :class="isCollapsed ? 'justify-center px-2' : 'justify-start gap-2 px-2'"
        type="button"
        :aria-label="ui.sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'"
        :title="ui.sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'"
        @click="ui.toggleSidebar()"
      >
        <IconPanelRight v-if="ui.sidebarCollapsed" />
        <IconPanelLeft v-else />
        <span v-if="!isCollapsed">{{ ui.sidebarCollapsed ? 'Expandir' : 'Recolher' }}</span>
      </button>

      <button
        class="btn-ghost w-full text-ink-300 hover:text-white"
        :class="isCollapsed ? 'justify-center px-2' : 'justify-start px-2'"
        type="button"
        title="Sair"
        @click="logout"
      >
        {{ isCollapsed ? 'S' : 'Sair' }}
      </button>
    </div>
  </aside>
</template>
