import { describe, it, expect, vi, beforeEach } from 'vitest';
import { validate } from './validator';
import { z } from 'zod';

describe('validator middleware', () => {
  let mockReq: any;
  let mockRes: any;
  let mockNext: any;

  beforeEach(() => {
    mockReq = {
      body: {},
      query: {},
      params: {},
    };
    mockRes = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };
    mockNext = vi.fn();
  });

  describe('validate with body', () => {
    const schema = z.object({
      username: z.string().min(3),
      email: z.string().email(),
      age: z.number().int().positive().optional(),
    });

    it('should pass validation with valid data', () => {
      mockReq.body = { username: 'testuser', email: 'test@example.com', age: 25 };

      const middleware = validate(schema);
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.json).not.toHaveBeenCalled();
    });

    it('should fail validation with invalid email', () => {
      mockReq.body = { username: 'testuser', email: 'invalid-email' };

      const middleware = validate(schema);
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(422);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'VALIDATION_ERROR',
          }),
        }),
      );
    });

    it('should fail validation with short username', () => {
      mockReq.body = { username: 'ab', email: 'test@example.com' };

      const middleware = validate(schema);
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(422);
    });

    it('should pass with optional field omitted', () => {
      mockReq.body = { username: 'testuser', email: 'test@example.com' };

      const middleware = validate(schema);
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('validate with query', () => {
    const schema = z.object({
      page: z.string().regex(/^\d+$/).transform(Number),
      pageSize: z.string().regex(/^\d+$/).transform(Number).optional(),
    });

    it('should validate query parameters', () => {
      mockReq.query = { page: '1', pageSize: '20' };

      const middleware = validate(schema, 'query');
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.query).toEqual({ page: 1, pageSize: 20 });
    });

    it('should fail with non-numeric page', () => {
      mockReq.query = { page: 'abc' };

      const middleware = validate(schema, 'query');
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(422);
    });
  });

  describe('validate with params', () => {
    const schema = z.object({
      id: z.string().uuid(),
    });

    it('should validate route params', () => {
      mockReq.params = { id: '550e8400-e29b-41d4-a716-446655440000' };

      const middleware = validate(schema, 'params');
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should fail with invalid UUID', () => {
      mockReq.params = { id: 'invalid-uuid' };

      const middleware = validate(schema, 'params');
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(422);
    });
  });
});