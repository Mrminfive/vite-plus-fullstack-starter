import { HealthResponseSchema } from '@repo/contracts/health';
import { queryOptions } from '@tanstack/react-query';
import { httpClient } from '../../../shared/api/http-client';

export const healthKeys = {
  all: ['health'] as const,
};

export const healthQueries = {
  status: () =>
    queryOptions({
      queryKey: healthKeys.all,
      queryFn: async ({ signal }) => {
        const raw = await httpClient.get<unknown>('/api/v1/health', { signal });
        return HealthResponseSchema.parse(raw);
      },
      staleTime: 30_000,
    }),
};
