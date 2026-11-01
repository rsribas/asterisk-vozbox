import { api } from './api'

export interface StorageConfigPublic {
  id: number
  name: string
  bucket: string
  region: string
  accessKeyId: string
  secretAccessKeyMasked: string
  hasSecret: boolean
  endpoint: string | null
  forcePathStyle: boolean
  prefix: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface StorageStatus {
  configured: boolean
  config: {
    id: number
    name: string
    bucket: string
    region: string
    endpoint: string | null
    forcePathStyle: boolean
    prefix: string
    isActive: boolean
    createdAt: string
    updatedAt: string
  } | null
}

export interface StorageConfigPayload {
  name?: string
  bucket: string
  region?: string
  accessKeyId: string
  secretAccessKey?: string
  endpoint?: string | null
  forcePathStyle?: boolean
  prefix?: string
  isActive?: boolean
}

export interface S3ObjectItem {
  key: string
  name: string
  size: number
  lastModified: string | null
  storageClass: string | null
}

export interface S3ListResponse {
  data: S3ObjectItem[]
  prefix: string
  nextContinuationToken: string | null
  isTruncated: boolean
  bucket: string
  recursive?: boolean
  scannedPages?: number
}

export async function fetchStorageStatus(): Promise<StorageStatus> {
  const { data } = await api.get<StorageStatus>('/storage/status')
  return data
}

export async function fetchStorageConfigs(): Promise<StorageConfigPublic[]> {
  const { data } = await api.get<{ data: StorageConfigPublic[] }>('/storage/config')
  return data.data
}

export async function saveStorageConfig(
  payload: StorageConfigPayload
): Promise<StorageConfigPublic> {
  const { data } = await api.put<StorageConfigPublic>('/storage/config', payload)
  return data
}

export async function listStorageObjects(params: {
  search?: string
  prefix?: string
  continuationToken?: string
  maxKeys?: number
}): Promise<S3ListResponse> {
  const { data } = await api.get<S3ListResponse>('/storage/objects', { params })
  return data
}

export async function getObjectSignedUrl(key: string): Promise<{
  url: string
  expiresIn: number
  key: string
}> {
  const { data } = await api.get<{ url: string; expiresIn: number; key: string }>(
    '/storage/objects/url',
    { params: { key } }
  )
  return data
}
