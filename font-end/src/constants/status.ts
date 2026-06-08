export const STATUS_MAP = {
  active: { color: 'success', label: '启用' },
  inactive: { color: 'default', label: '停用' },
  banned: { color: 'error', label: '禁用' },
  draft: { color: 'default', label: '草稿' },
  archived: { color: 'warning', label: '已归档' },
  processing: { color: 'processing', label: '处理中' },
  ready: { color: 'success', label: '就绪' },
  uploading: { color: 'processing', label: '上传中' },
  completed: { color: 'success', label: '已完成' },
  pending: { color: 'default', label: '等待中' },
  running: { color: 'processing', label: '运行中' },
  failed: { color: 'error', label: '失败' },
  error: { color: 'error', label: '错误' },
} as const;

export type StatusKey = keyof typeof STATUS_MAP;
