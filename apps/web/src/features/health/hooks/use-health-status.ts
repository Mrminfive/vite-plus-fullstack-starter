import { useQuery } from '@tanstack/react-query';
import { healthQueries } from '../api/queries';

export function useHealthStatus() {
  const { data, isLoading, isError } = useQuery(healthQueries.status());

  return {
    isLoading,
    isOffline: isError || !data,
    status: data?.status ?? null,
    database: data?.database ?? null,
  };
}
