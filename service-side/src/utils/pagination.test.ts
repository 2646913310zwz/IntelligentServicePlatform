import { describe, it, expect } from 'vitest';
import { parsePagination } from './pagination';

describe('parsePagination', () => {
  it('should return default values when no query params provided', () => {
    const result = parsePagination({});
    expect(result).toEqual({ page: 1, pageSize: 20 });
  });

  it('should parse valid page and pageSize', () => {
    const result = parsePagination({ page: '3', page_size: '50' });
    expect(result).toEqual({ page: 3, pageSize: 50 });
  });

  it('should enforce minimum page of 1', () => {
    const result = parsePagination({ page: '-5', page_size: '10' });
    expect(result).toEqual({ page: 1, pageSize: 10 });
  });

  it('should enforce minimum pageSize of 1', () => {
    const result = parsePagination({ page: '1', page_size: '-10' });
    expect(result).toEqual({ page: 1, pageSize: 1 });
  });

  it('should enforce maximum pageSize', () => {
    const result = parsePagination({ page: '1', page_size: '200' });
    expect(result).toEqual({ page: 1, pageSize: 100 });
  });

  it('should use custom defaultPageSize', () => {
    const result = parsePagination({}, 50);
    expect(result).toEqual({ page: 1, pageSize: 50 });
  });

  it('should use custom maxPageSize', () => {
    const result = parsePagination({ page_size: '500' }, 20, 200);
    expect(result).toEqual({ page: 1, pageSize: 200 });
  });

  it('should handle non-numeric values gracefully', () => {
    const result = parsePagination({ page: 'abc', page_size: 'xyz' });
    expect(result).toEqual({ page: 1, pageSize: 20 });
  });
});