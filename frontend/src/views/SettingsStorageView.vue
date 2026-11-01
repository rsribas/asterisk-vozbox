<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import {
  fetchStorageConfigs,
  saveStorageConfig,
  type StorageConfigPublic,
} from '@/services/storageService'

const auth = useAuthStore()
const router = useRouter()
const loading = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)
const configs = ref<StorageConfigPublic[]>([])

const form = reactive({
  name: 'Gravações S3',
  bucket: '',
  region: 'sa-east-1',
  accessKeyId: '',
  secretAccessKey: '',
  endpoint: '',
  forcePathStyle: false,
  prefix: '',
})

function fillFrom(config: StorageConfigPublic) {
  form.name = config.name
  form.bucket = config.bucket
  form.region = config.region
  form.accessKeyId = config.accessKeyId
  form.secretAccessKey = ''
  form.endpoint = config.endpoint || ''
  form.forcePathStyle = config.forcePathStyle
  form.prefix = config.prefix || ''
}

async function load() {
  loading.value = true
  error.value = null
  try {
    configs.value = await fetchStorageConfigs()
    const active = configs.value.find((c) => c.isActive) || configs.value[0]
    if (active) fillFrom(active)
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Falha ao carregar configurações'
  } finally {
    loading.value = false
  }
}

async function onSubmit() {
  if (!form.bucket.trim() || !form.accessKeyId.trim()) {
    error.value = 'Bucket e Access Key ID são obrigatórios'
    return
  }

  if (!configs.value.length && !form.secretAccessKey.trim()) {
    error.value = 'Secret Access Key é obrigatória na primeira configuração'
    return
  }

  saving.value = true
  error.value = null
  success.value = null

  try {
    const saved = await saveStorageConfig({
      name: form.name.trim() || 'Gravações S3',
      bucket: form.bucket.trim(),
      region: form.region.trim() || 'us-east-1',
      accessKeyId: form.accessKeyId.trim(),
      secretAccessKey: form.secretAccessKey.trim() || undefined,
      endpoint: form.endpoint.trim() || null,
      forcePathStyle: form.forcePathStyle,
      prefix: form.prefix.trim(),
      isActive: true,
    })
    success.value = 'Configuração S3 salva com sucesso'
    form.secretAccessKey = ''
    configs.value = [saved]
    fillFrom(saved)
  } catch (err) {
    error.value =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'Não foi possível salvar a configuração'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  if (!auth.isAdmin) {
    await router.replace({ name: 'dashboard' })
    return
  }
  await load()
})
</script>

<template>
  <div class="space-y-6">
    <p class="text-sm text-ink-600 dark:text-ink-300">
      Informe as credenciais do bucket AWS S3 (ou compatível) usado para as gravações.
      A página <strong>Armazenamento de Gravações</strong> usa a configuração ativa.
    </p>

    <form class="panel space-y-4 p-5" @submit.prevent="onSubmit">
      <h2 class="text-base font-semibold text-ink-900 dark:text-ink-50">Bucket S3</h2>

      <div class="grid gap-4 md:grid-cols-2">
        <div>
          <label class="label-field" for="s3Name">Nome</label>
          <input id="s3Name" v-model="form.name" class="input-field" type="text" />
        </div>
        <div>
          <label class="label-field" for="s3Bucket">Bucket *</label>
          <input id="s3Bucket" v-model="form.bucket" class="input-field" type="text" required />
        </div>
        <div>
          <label class="label-field" for="s3Region">Região</label>
          <input
            id="s3Region"
            v-model="form.region"
            class="input-field"
            type="text"
            placeholder="sa-east-1"
          />
        </div>
        <div>
          <label class="label-field" for="s3Prefix">Prefixo (pasta)</label>
          <input
            id="s3Prefix"
            v-model="form.prefix"
            class="input-field"
            type="text"
            placeholder="gravacoes/"
          />
        </div>
        <div>
          <label class="label-field" for="s3Access">Access Key ID *</label>
          <input id="s3Access" v-model="form.accessKeyId" class="input-field" type="text" required />
        </div>
        <div>
          <label class="label-field" for="s3Secret">
            Secret Access Key
            <span v-if="configs.length" class="font-normal text-ink-400">
              (deixe em branco para manter)
            </span>
          </label>
          <input
            id="s3Secret"
            v-model="form.secretAccessKey"
            class="input-field"
            type="password"
            autocomplete="new-password"
            :placeholder="configs[0]?.secretAccessKeyMasked || ''"
          />
        </div>
        <div class="md:col-span-2">
          <label class="label-field" for="s3Endpoint">Endpoint customizado (opcional)</label>
          <input
            id="s3Endpoint"
            v-model="form.endpoint"
            class="input-field"
            type="url"
            placeholder="https://s3.sa-east-1.amazonaws.com ou MinIO"
          />
        </div>
        <div class="flex items-center gap-2 md:col-span-2">
          <input
            id="s3PathStyle"
            v-model="form.forcePathStyle"
            class="h-4 w-4 accent-brand-600"
            type="checkbox"
          />
          <label for="s3PathStyle" class="text-sm text-ink-700 dark:text-ink-300">
            Force path style (recomendado para MinIO / alguns S3-compatíveis)
          </label>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        <button class="btn-primary" type="submit" :disabled="saving || loading">
          {{ saving ? 'Salvando...' : 'Salvar configuração' }}
        </button>
      </div>
    </form>

    <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300" role="alert">
      {{ error }}
    </p>
    <p
      v-if="success"
      class="rounded-md bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-950/40 dark:text-brand-200"
      role="status"
    >
      {{ success }}
    </p>
  </div>
</template>
