<script setup lang="ts">
import { reactive, watch } from 'vue'

export interface CdrFilterModel {
  dataInicio: string
  dataFim: string
  src: string
  dst: string
  disposition: string
  accountcode: string
}

const props = defineProps<{
  modelValue: CdrFilterModel
  loading?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: CdrFilterModel]
  submit: []
  reset: []
}>()

const local = reactive({ ...props.modelValue })

watch(
  () => props.modelValue,
  (value) => {
    Object.assign(local, value)
  }
)

function sync() {
  emit('update:modelValue', { ...local })
}

function onSubmit() {
  sync()
  emit('submit')
}

function onReset() {
  emit('reset')
}
</script>

<template>
  <form
    class="panel p-5"
    @submit.prevent="onSubmit"
  >
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <div>
        <label class="label-field" for="dataInicio">Data início</label>
        <input id="dataInicio" v-model="local.dataInicio" class="input-field" type="date" />
      </div>
      <div>
        <label class="label-field" for="dataFim">Data fim</label>
        <input id="dataFim" v-model="local.dataFim" class="input-field" type="date" />
      </div>
      <div>
        <label class="label-field" for="src">Origem</label>
        <input
          id="src"
          v-model="local.src"
          class="input-field"
          type="text"
          placeholder="Ramal ou nº do Caller ID"
          title="Busca no src, no ramal entre aspas do Caller ID e no número entre &lt;&gt;"
        />
      </div>
      <div>
        <label class="label-field" for="dst">Destino</label>
        <input id="dst" v-model="local.dst" class="input-field" type="text" placeholder="Ex: 0800" />
      </div>
      <div>
        <label class="label-field" for="disposition">Status</label>
        <select id="disposition" v-model="local.disposition" class="input-field">
          <option value="">Todos</option>
          <option value="ANSWERED">Atendida</option>
          <option value="NO ANSWER">Não atendida</option>
          <option value="BUSY">Ocupado</option>
          <option value="FAILED">Falhou</option>
          <option value="CONGESTION">Congestionamento</option>
        </select>
      </div>
      <div>
        <label class="label-field" for="accountcode">Accountcode</label>
        <select id="accountcode" v-model="local.accountcode" class="input-field">
          <option value="">Todos</option>
          <option value="1">1 — Entrada</option>
          <option value="1.01">1.01 — Entrada telemarketing</option>
          <option value="2">2 — Saída</option>
          <option value="2.01">2.01 — Saída telemarketing</option>
          <option value="9">9 — Interna</option>
          <option value="outras">Outras</option>
        </select>
      </div>
    </div>

    <div class="mt-5 flex flex-wrap gap-2">
      <button class="btn-primary" type="submit" :disabled="loading">
        {{ loading ? 'Buscando...' : 'Buscar' }}
      </button>
      <button class="btn-ghost border border-ink-200 dark:border-ink-700" type="button" :disabled="loading" @click="onReset">
        Limpar
      </button>
    </div>
  </form>
</template>
