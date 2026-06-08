import { Result, Button } from 'antd';
import type { UseQueryResult } from '@tanstack/react-query';

interface ErrorDisplayProps {
  error: Error | null;
  refetch?: () => void;
  title?: string;
}

/** 通用查询错误展示组件，用于 useQuery error 状态的统一兜底 */
export default function ErrorDisplay({ error, refetch, title = '加载失败' }: ErrorDisplayProps) {
  return (
    <div className="flex items-center justify-center h-full min-h-[400px] p-8">
      <Result
        status="error"
        title={title}
        subTitle={error?.message || '网络异常或服务不可用，请稍后重试'}
        extra={
          refetch ? (
            <Button type="primary" onClick={refetch}>
              重新加载
            </Button>
          ) : (
            <Button onClick={() => window.location.reload()}>刷新页面</Button>
          )
        }
      />
    </div>
  );
}

/** 合并多个 useQuery 的 error，返回第一个非空 error */
export function pickFirstError(...results: UseQueryResult[]): Error | null {
  for (const r of results) {
    if (r.error) return r.error as Error;
  }
  return null;
}

/** 合并多个 useQuery 的 refetch */
export function refetchAll(...results: UseQueryResult[]): () => void {
  return () => {
    for (const r of results) {
      if (r.error) r.refetch();
    }
  };
}
