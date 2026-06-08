import { generateEmbedding, generateEmbeddings, cosineSimilarity } from './aiService.js';
import { query, execute } from '../../database/connection.js';
import type { IDocumentChunk } from '../../types/models.js';

export async function embedAndStore(
  chunks: { content: string; metadata: Record<string, unknown> }[],
  documentId: string,
  knowledgeBaseId: string,
): Promise<void> {
  const texts = chunks.map((c) => c.content);
  const embeddings = await generateEmbeddings(texts);

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const embedding = embeddings[i];
    if (!chunk || !embedding) continue;

    await execute(
      `INSERT INTO document_chunks (document_id, knowledge_base_id, content, embedding, chunk_index, metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [documentId, knowledgeBaseId, chunk.content, JSON.stringify(embedding), i, JSON.stringify(chunk.metadata)],
    );
  }
}

export async function semanticSearch(
  queryText: string,
  knowledgeBaseId: string,
  topK = 5,
): Promise<{ chunk: IDocumentChunk; score: number }[]> {
  const queryEmbedding = await generateEmbedding(queryText);

  const candidateLimit = Math.min(topK * 10, 500);

  const result = await query<IDocumentChunk>(
    `SELECT * FROM document_chunks
     WHERE knowledge_base_id = ?
     AND embedding IS NOT NULL
     ORDER BY id DESC
     LIMIT ?`,
    [knowledgeBaseId, candidateLimit],
  );

  const scored = result.rows
    .map((chunk) => {
      let embeddingArr: number[] = [];
      if (chunk.embedding) {
        try {
          embeddingArr = typeof chunk.embedding === 'string' ? JSON.parse(chunk.embedding) : chunk.embedding;
        } catch { /* invalid embedding */ }
      }
      return {
        chunk,
        score: embeddingArr.length > 0 ? cosineSimilarity(queryEmbedding, embeddingArr) : 0,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored;
}

export async function hybridSearch(
  queryText: string,
  knowledgeBaseId: string,
  topK = 5,
): Promise<{ chunk: IDocumentChunk; score: number }[]> {
  return semanticSearch(queryText, knowledgeBaseId, topK);
}
