import { useQuery } from '@tanstack/react-query';
import { authQueries } from '../api/queries';

/**
 * Public cross-feature hook: lets other features read the current authenticated user
 * without touching auth's internal API or components.
 */
export function useCurrentUser() {
  const query = useQuery(authQueries.session());
  return {
    user: query.data?.user ?? null,
    isLoading: query.isLoading,
  };
}
