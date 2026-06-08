import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { ragQuery, ragStreamQuery } from '../../services/ai/ragService.js';
import { embedAndStore, semanticSearch } from '../../services/ai/embeddingService.js';
import type { IKnowledgeBase, IDocument, IPaginatedResponse, IDocumentChunk } from '../../types/models.js';

interface KnowledgeBaseCreate {
  name: string;
  description?: string;
  chunk_size?: number;
  chunk_overlap?: number;
}

export async function createKnowledgeBase(
  organizationId: string,
  input: KnowledgeBaseCreate,
): Promise<IKnowledgeBase> {
  const id = uuidv4();
  await execute(
    `INSERT INTO knowledge_bases (id, organization_id, name, description, chunk_size, chunk_overlap)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, organizationId, input.name, input.description ?? null, input.chunk_size ?? 1000, input.chunk_overlap ?? 200],
  );
  const result = await query<IKnowledgeBase>('SELECT * FROM knowledge_bases WHERE id = ?', [id]);
  return result.rows[0]!;
}

export async function getKnowledgeBases(
  organizationId: string,
  page: number,
  pageSize: number,
): Promise<IPaginatedResponse<IKnowledgeBase>> {
  const offset = (page - 1) * pageSize;
  const [dataRes, countRes] = await Promise.all([
    query<IKnowledgeBase>(
      'SELECT * FROM knowledge_bases WHERE organization_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [organizationId, pageSize, offset],
    ),
    query<{ count: string }>(
      'SELECT COUNT(*) as count FROM knowledge_bases WHERE organization_id = ?',
      [organizationId],
    ),
  ]);
  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  return { data: dataRes.rows, pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) } };
}

export async function getKnowledgeBase(id: string, organizationId: string): Promise<IKnowledgeBase> {
  const result = await query<IKnowledgeBase>(
    'SELECT * FROM knowledge_bases WHERE id = ? AND organization_id = ?',
    [id, organizationId],
  );
  if (!result.rows[0]) throw new AppError(404, 'KB_NOT_FOUND', '知识库不存在');
  return result.rows[0];
}

export async function updateKnowledgeBase(
  id: string,
  organizationId: string,
  updates: Partial<KnowledgeBaseCreate>,
): Promise<IKnowledgeBase> {
  await getKnowledgeBase(id, organizationId);
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(value);
    }
  }
  if (fields.length === 0) return getKnowledgeBase(id, organizationId);
  fields.push('updated_at = NOW()');
  values.push(id);
  await execute(
    `UPDATE knowledge_bases SET ${fields.join(', ')} WHERE id = ?`,
    values,
  );
  return getKnowledgeBase(id, organizationId);
}

export async function deleteKnowledgeBase(id: string, organizationId: string): Promise<void> {
  await getKnowledgeBase(id, organizationId);
  await execute('DELETE FROM document_chunks WHERE knowledge_base_id = ?', [id]);
  await execute('DELETE FROM documents WHERE knowledge_base_id = ?', [id]);
  await execute('DELETE FROM knowledge_bases WHERE id = ?', [id]);
}

export async function addDocument(
  knowledgeBaseId: string,
  organizationId: string,
  file: Express.Multer.File,
): Promise<IDocument> {
  await getKnowledgeBase(knowledgeBaseId, organizationId);
  const id = uuidv4();

  await execute(
    `INSERT INTO documents (id, knowledge_base_id, filename, file_type, file_size, file_path, status)
     VALUES (?, ?, ?, ?, ?, ?, 'processing')`,
    [id, knowledgeBaseId, file.originalname, file.mimetype, file.size, file.path],
  );

  const result = await query<IDocument>('SELECT * FROM documents WHERE id = ?', [id]);
  const doc = result.rows[0]!;

  processDocument(doc).catch(console.error);
  await execute('UPDATE knowledge_bases SET document_count = document_count + 1 WHERE id = ?', [knowledgeBaseId]);

  return doc;
}

async function processDocument(doc: IDocument): Promise<void> {
  try {
    const fs = await import('fs/promises');
    let fileContent = '';

    if (doc.file_type.includes('pdf') || doc.filename.toLowerCase().endsWith('.pdf')) {
      const pdfParse = await import('pdf-parse');
      const pdfBuffer = await fs.readFile(doc.file_path);
      const pdfData = await pdfParse.default(pdfBuffer);
      fileContent = pdfData.text;
    } else if (doc.file_type.includes('word') || doc.filename.toLowerCase().endsWith('.docx')) {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ path: doc.file_path });
      fileContent = result.value;
    } else if (doc.file_type.includes('sheet') || doc.filename.toLowerCase().endsWith('.xlsx')) {
      const XLSX = await import('xlsx');
      const workbook = XLSX.readFile(doc.file_path);
      fileContent = workbook.SheetNames.map((name) => {
        const sheet = workbook.Sheets[name]!;
        if (!sheet) return '';
        return XLSX.utils.sheet_to_csv(sheet);
      }).join('\n');
    } else {
      fileContent = await fs.readFile(doc.file_path, 'utf-8');
    }

    const chunks = splitText(fileContent, 1000, 200);
    await embedAndStore(
      chunks.map((c) => ({ content: c, metadata: { document_id: doc.id, filename: doc.filename } })),
      doc.id,
      doc.knowledge_base_id,
    );
    await execute(
      'UPDATE documents SET status = ?, chunk_count = ?, updated_at = NOW() WHERE id = ?',
      ['completed', chunks.length, doc.id],
    );
  } catch (error) {
    await execute(
      'UPDATE documents SET status = ?, error_message = ?, updated_at = NOW() WHERE id = ?',
      ['error', error instanceof Error ? error.message : '处理失败', doc.id],
    );
  }
}

function splitText(text: string, chunkSize: number, overlap: number): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = start + chunkSize;
    chunks.push(text.slice(start, end));
    start += chunkSize - overlap;
  }
  return chunks;
}

export async function askKnowledgeBase(
  knowledgeBaseId: string,
  organizationId: string,
  question: string,
  topK = 5,
): Promise<{ answer: string; sources: { content: string; score: number }[] }> {
  await getKnowledgeBase(knowledgeBaseId, organizationId);
  return ragQuery(question, [knowledgeBaseId], { topK });
}

export async function* askKnowledgeBaseStream(
  knowledgeBaseId: string,
  organizationId: string,
  question: string,
  topK = 5,
): AsyncGenerator<{ type: 'sources' | 'chunk'; content: unknown }, void, unknown> {
  await getKnowledgeBase(knowledgeBaseId, organizationId);
  yield* ragStreamQuery(question, [knowledgeBaseId], { topK });
}
