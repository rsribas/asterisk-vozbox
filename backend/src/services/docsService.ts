import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env';

export interface DocListItem {
  slug: string;
  title: string;
  updatedAt: string | null;
}

export interface DocDetail extends DocListItem {
  content: string;
}

function httpError(message: string, status: number): Error {
  return Object.assign(new Error(message), { status });
}

/** Slug seguro: apenas letras, números, hífen e underscore */
const SLUG_RE = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i;

export function assertValidSlug(slug: string): string {
  const cleaned = (slug || '').trim().replace(/\.md$/i, '');
  if (!cleaned || !SLUG_RE.test(cleaned)) {
    throw httpError(
      'Slug inválido. Use apenas letras, números, hífen ou underscore (ex.: bem-vindo).',
      400
    );
  }
  return cleaned.toLowerCase();
}

function docsDir(): string {
  return env.docsDir;
}

function filePathForSlug(slug: string): string {
  const safe = assertValidSlug(slug);
  const full = path.resolve(docsDir(), `${safe}.md`);
  const root = path.resolve(docsDir());
  if (!full.startsWith(root + path.sep) && full !== root) {
    throw httpError('Caminho de documento inválido', 400);
  }
  return full;
}

async function ensureDocsDir(): Promise<void> {
  await fs.mkdir(docsDir(), { recursive: true });
}

function titleFromContent(content: string, fallback: string): string {
  const match = content.match(/^#\s+(.+)$/m);
  if (match?.[1]) return match[1].trim();
  return fallback;
}

/**
 * Lista arquivos .md do diretório docs (ordenados por título).
 */
export async function listDocs(): Promise<DocListItem[]> {
  await ensureDocsDir();
  const entries = await fs.readdir(docsDir(), { withFileTypes: true });
  const items: DocListItem[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.md')) continue;
    const slug = entry.name.replace(/\.md$/i, '');
    if (!SLUG_RE.test(slug)) continue;

    const full = path.join(docsDir(), entry.name);
    const [stat, content] = await Promise.all([
      fs.stat(full),
      fs.readFile(full, 'utf8'),
    ]);

    items.push({
      slug: slug.toLowerCase(),
      title: titleFromContent(content, slug),
      updatedAt: stat.mtime.toISOString(),
    });
  }

  items.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  return items;
}

/** Lê um documento pelo slug. */
export async function getDoc(slug: string): Promise<DocDetail> {
  const safe = assertValidSlug(slug);
  const full = filePathForSlug(safe);

  try {
    const [content, stat] = await Promise.all([
      fs.readFile(full, 'utf8'),
      fs.stat(full),
    ]);
    return {
      slug: safe,
      title: titleFromContent(content, safe),
      content,
      updatedAt: stat.mtime.toISOString(),
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw httpError('Documento não encontrado', 404);
    }
    throw error;
  }
}

/** Cria um novo .md (admin). */
export async function createDoc(input: {
  slug: string;
  content?: string;
}): Promise<DocDetail> {
  const safe = assertValidSlug(input.slug);
  await ensureDocsDir();
  const full = filePathForSlug(safe);

  try {
    await fs.access(full);
    throw httpError('Já existe um documento com este slug', 409);
  } catch (error) {
    if ((error as { status?: number }).status === 409) throw error;
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  const content =
    (input.content ?? '').trim() ||
    `# ${safe}\n\nEscreva o conteúdo deste documento em Markdown.\n`;

  await fs.writeFile(full, content, 'utf8');
  return getDoc(safe);
}

/** Atualiza o conteúdo de um .md existente (admin). */
export async function updateDoc(
  slug: string,
  content: string
): Promise<DocDetail> {
  const safe = assertValidSlug(slug);
  const full = filePathForSlug(safe);

  try {
    await fs.access(full);
  } catch {
    throw httpError('Documento não encontrado', 404);
  }

  if (typeof content !== 'string') {
    throw httpError('Conteúdo é obrigatório', 400);
  }

  await fs.writeFile(full, content, 'utf8');
  return getDoc(safe);
}

/** Remove um documento (admin). */
export async function deleteDoc(slug: string): Promise<void> {
  const safe = assertValidSlug(slug);
  const full = filePathForSlug(safe);

  try {
    await fs.unlink(full);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw httpError('Documento não encontrado', 404);
    }
    throw error;
  }
}
