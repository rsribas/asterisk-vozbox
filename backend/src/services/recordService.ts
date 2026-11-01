import { Op, WhereOptions } from 'sequelize';
import { env } from '../config/env';
import { Record, RecordStatus, RecordType } from '../models/Record';
import { User } from '../models/User';

/** Tipos válidos aceitos pelo integrador AGI / frontend */
export const RECORD_TYPES: readonly RecordType[] = [1, 3, 4, 5, 6, 7, 8];

export const RECORD_TYPE_LABELS: { [K in RecordType]: string } = {
  1: 'Cemig',
  3: 'Pix',
  4: 'Adm',
  5: 'Cartão crédito',
  6: 'Boleto',
  7: 'Copasa',
  8: 'Ficha nova',
};

export interface CreateRecordInput {
  src?: string;
  dst?: string;
  status?: number;
  type: number;
  userfield?: string;
}

export interface ListRecordsFilters {
  status?: RecordStatus;
  type?: RecordType;
  src?: string;
  dst?: string;
  limit?: number;
  offset?: number;
}

export interface RecordCompletedByDto {
  id: number;
  name: string;
  email: string;
}

export interface RecordDto {
  id: number;
  src: string;
  dst: string;
  status: RecordStatus;
  type: RecordType;
  typeLabel: string;
  userfield: string;
  audioUrl: string | null;
  completedByUserId: number | null;
  completedBy: RecordCompletedByDto | null;
  createdAt: Date;
}

export interface PaginatedRecords {
  data: RecordDto[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
  };
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function httpError(message: string, status: number): Error {
  return Object.assign(new Error(message), { status });
}

function isRecordType(value: number): value is RecordType {
  return (RECORD_TYPES as readonly number[]).includes(value);
}

function isRecordStatus(value: number): value is RecordStatus {
  return value === 0 || value === 1;
}

/**
 * Monta a URL do WAV a partir da base PARCIAL_RECORDS_URL + userfield.
 * Aceita userfield com ou sem extensão .wav; se já for URL absoluta, devolve como está.
 */
export function buildAudioUrl(userfield: string): string | null {
  const field = (userfield || '').trim();
  if (!field) return null;

  if (/^https?:\/\//i.test(field)) {
    return field;
  }

  const base = env.parcialRecordsUrl;
  if (!base) return null;

  const file = field.replace(/^\//, '');
  const withExt = /\.wav$/i.test(file) ? file : `${file}.wav`;
  return `${base}/${withExt}`;
}

function toDto(record: Record): RecordDto {
  const type = record.type as RecordType;
  const completedByUser = record.completedByUser;

  return {
    id: record.id,
    src: record.src,
    dst: record.dst,
    status: record.status as RecordStatus,
    type,
    typeLabel: RECORD_TYPE_LABELS[type] ?? String(type),
    userfield: record.userfield,
    audioUrl: buildAudioUrl(record.userfield),
    completedByUserId: record.completedByUserId ?? null,
    completedBy: completedByUser
      ? {
          id: completedByUser.id,
          name: completedByUser.name,
          email: completedByUser.email,
        }
      : null,
    createdAt: record.createdAt,
  };
}

/** Cria um registro enviado pelo Asterisk AGI (status padrão: pendente). */
export async function createRecord(input: CreateRecordInput): Promise<RecordDto> {
  const type = Number(input.type);
  if (!Number.isFinite(type) || !isRecordType(type)) {
    throw httpError(
      `Tipo inválido. Valores aceitos: ${RECORD_TYPES.join(', ')}`,
      400
    );
  }

  let status: RecordStatus = 1;
  if (input.status !== undefined && input.status !== null) {
    const parsed = Number(input.status);
    if (!isRecordStatus(parsed)) {
      throw httpError('Status inválido. Use 1 (pendente) ou 0 (concluído)', 400);
    }
    status = parsed;
  }

  const record = await Record.create({
    src: (input.src ?? '').toString().trim().slice(0, 80),
    dst: (input.dst ?? '').toString().trim().slice(0, 80),
    status,
    type,
    userfield: (input.userfield ?? '').toString().trim().slice(0, 255),
    completedByUserId: null,
  });

  return toDto(record);
}

/**
 * Lista registros com paginação severa e filtros indexados (status, type, src, dst).
 * Inclui o usuário que concluiu a monitoria (quando houver).
 */
export async function listRecords(filters: ListRecordsFilters = {}): Promise<PaginatedRecords> {
  const limit = Math.min(
    Math.max(1, Number(filters.limit) || DEFAULT_LIMIT),
    MAX_LIMIT
  );
  const offset = Math.max(0, Number(filters.offset) || 0);

  const where: WhereOptions = {};

  if (filters.status !== undefined) {
    where.status = filters.status;
  }

  if (filters.type !== undefined) {
    where.type = filters.type;
  }

  if (filters.src?.trim()) {
    where.src = { [Op.like]: `${filters.src.trim()}%` };
  }

  if (filters.dst?.trim()) {
    where.dst = { [Op.like]: `${filters.dst.trim()}%` };
  }

  const { rows, count } = await Record.findAndCountAll({
    where,
    limit,
    offset,
    include: [
      {
        model: User,
        as: 'completedByUser',
        attributes: ['id', 'name', 'email'],
        required: false,
      },
    ],
    order: [
      ['status', 'DESC'],
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });

  const totalPages = count === 0 ? 0 : Math.ceil(count / limit);

  return {
    data: rows.map(toDto),
    pagination: {
      total: count,
      limit,
      offset,
      page: Math.floor(offset / limit) + 1,
      totalPages,
    },
  };
}

/**
 * Marca o registro como concluído (status = 0) e associa o usuário autenticado
 * que pressionou "Concluir" na monitoria.
 */
export async function completeRecord(recordId: number, userId: number): Promise<RecordDto> {
  const record = await Record.findByPk(recordId, {
    include: [
      {
        model: User,
        as: 'completedByUser',
        attributes: ['id', 'name', 'email'],
        required: false,
      },
    ],
  });

  if (!record) {
    throw httpError('Registro não encontrado', 404);
  }

  if (record.status === 0) {
    throw httpError('Registro já está concluído', 409);
  }

  record.status = 0;
  record.completedByUserId = userId;
  await record.save();

  // Recarrega associação para devolver o nome no DTO
  await record.reload({
    include: [
      {
        model: User,
        as: 'completedByUser',
        attributes: ['id', 'name', 'email'],
        required: false,
      },
    ],
  });

  return toDto(record);
}
