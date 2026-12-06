import { useQuery } from '@tanstack/react-query';
import { authQueries } from '../api/queries';

/**
 * 跨 Feature 公开 Hook：允许其他模块读取当前登录用户，无需触碰 auth 内部实现。
 */
export function useCurrentUser() {
  const query = useQuery(authQueries.session());
  return {
    user: query.data?.user ?? null,
    isLoading: query.isLoading,
  };
}
