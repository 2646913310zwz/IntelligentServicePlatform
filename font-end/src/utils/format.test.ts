import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  formatNumber,
  formatCurrency,
  formatFileSize,
  formatDate,
  formatRelativeTime,
  formatDuration,
  truncateText,
} from './format';

describe('format utilities', () => {
  describe('formatNumber', () => {
    it('should format numbers less than 1000 with locale string', () => {
      expect(formatNumber(999)).toBe('999');
      expect(formatNumber(123)).toBe('123');
    });

    it('should format thousands with K suffix', () => {
      expect(formatNumber(1500)).toBe('1.5K');
      expect(formatNumber(2345)).toBe('2.3K');
    });

    it('should format millions with M suffix', () => {
      expect(formatNumber(1500000)).toBe('1.5M');
      expect(formatNumber(2345000)).toBe('2.3M');
    });
  });

  describe('formatCurrency', () => {
    it('should format with default currency symbol', () => {
      expect(formatCurrency(100)).toBe('¥100.00');
      expect(formatCurrency(99.9)).toBe('¥99.90');
    });

    it('should format with custom currency symbol', () => {
      expect(formatCurrency(100, '$')).toBe('$100.00');
      expect(formatCurrency(100, '€')).toBe('€100.00');
    });
  });

  describe('formatFileSize', () => {
    it('should handle zero bytes', () => {
      expect(formatFileSize(0)).toBe('0 B');
    });

    it('should format bytes', () => {
      expect(formatFileSize(500)).toBe('500 B');
    });

    it('should format kilobytes', () => {
      expect(formatFileSize(1024)).toBe('1.0 KB');
      expect(formatFileSize(1536)).toBe('1.5 KB');
    });

    it('should format megabytes', () => {
      expect(formatFileSize(1048576)).toBe('1.0 MB');
      expect(formatFileSize(1572864)).toBe('1.5 MB');
    });

    it('should format gigabytes', () => {
      expect(formatFileSize(1073741824)).toBe('1.0 GB');
    });
  });

  describe('formatDate', () => {
    it('should format date with default template', () => {
      const result = formatDate('2024-01-15T10:30:00Z');
      expect(result).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    });

    it('should format date with custom template', () => {
      const result = formatDate('2024-01-15T10:30:00Z', 'MM/DD/YYYY');
      expect(result).toBe('01/15/2024');
    });

    it('should handle Date objects', () => {
      const date = new Date('2024-01-15T10:30:00Z');
      const result = formatDate(date);
      expect(result).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    });
  });

  describe('formatRelativeTime', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2024-01-15T12:00:00Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should return 刚刚 for recent times', () => {
      const result = formatRelativeTime(new Date('2024-01-15T11:59:30Z'));
      expect(result).toBe('刚刚');
    });

    it('should return minutes ago', () => {
      const result = formatRelativeTime(new Date('2024-01-15T11:30:00Z'));
      expect(result).toBe('30 分钟前');
    });

    it('should return hours ago', () => {
      const result = formatRelativeTime(new Date('2024-01-15T08:00:00Z'));
      expect(result).toBe('4 小时前');
    });

    it('should return days ago', () => {
      const result = formatRelativeTime(new Date('2024-01-14T12:00:00Z'));
      expect(result).toBe('1 天前');
    });

    it('should return date for older times', () => {
      const result = formatRelativeTime(new Date('2023-12-01T12:00:00Z'));
      expect(result).toBe('2023-12-01');
    });
  });

  describe('formatDuration', () => {
    it('should format milliseconds', () => {
      expect(formatDuration(500)).toBe('500ms');
      expect(formatDuration(999)).toBe('999ms');
    });

    it('should format seconds', () => {
      expect(formatDuration(1500)).toBe('1.5s');
      expect(formatDuration(30000)).toBe('30.0s');
    });

    it('should format minutes and seconds', () => {
      expect(formatDuration(90000)).toBe('1m 30s');
      expect(formatDuration(125000)).toBe('2m 5s');
    });
  });

  describe('truncateText', () => {
    it('should not truncate text shorter than maxLength', () => {
      expect(truncateText('Hello', 10)).toBe('Hello');
    });

    it('should not truncate text equal to maxLength', () => {
      expect(truncateText('Hello', 5)).toBe('Hello');
    });

    it('should truncate text longer than maxLength', () => {
      expect(truncateText('Hello World', 5)).toBe('Hello...');
      expect(truncateText('Hello World', 8)).toBe('Hello Wo...');
    });

    it('should handle empty strings', () => {
      expect(truncateText('', 5)).toBe('');
    });
  });
});