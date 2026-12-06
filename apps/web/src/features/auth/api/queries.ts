import { AuthSessionResponseSchema } from '@repo/contracts/auth';
import { queryOptions } from '@tanstack/react-query';
import { httpClient } from '../../../shared/api/http-client';

export const authKeys = {
  all: ['auth'] as const,
  session: () => [...authKeys.all, 'session'] as const,
};

export const authQueries = {
  session: () =>
    queryOptions({
      queryKey: authKeys.session(),
      queryFn: async ({ signal }) => {
        const raw = await httpClient.get<unknown>('/api/v1/auth/session', { signal });
        return AuthSessionResponseSchema.parse(raw);
      },
      staleTime: 60_000,
    }),
};
