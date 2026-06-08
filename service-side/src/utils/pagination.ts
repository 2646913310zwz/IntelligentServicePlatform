export function parsePagination(query: Record<string, unknown>, defaultPageSize = 20, maxPageSize = 100) {
  const page = Math.max(1, parseInt(query.page as string, 10) || 1);
  const pageSize = Math.min(maxPageSize, Math.max(1, parseInt(query.page_size as string, 10) || defaultPageSize));
  return { page, pageSize };
}
