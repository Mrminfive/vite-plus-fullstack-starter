import { SwitchUserBodySchema, UserSummarySchema } from '@repo/contracts/auth';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { httpClient } from '../../../shared/api/http-client';
import { resetSessionState } from '../../../shared/session/reset';
import { authQueries } from './queries';

export function useSwitchUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userId: string) => {
      const payload = SwitchUserBodySchema.parse({ userId });
      const raw = await httpClient.post<unknown>('/api/v1/auth/switch-user', payload);
      return UserSummarySchema.parse(raw);
    },
    onSuccess: async () => {
      // Atomic cleanup across TanStack Query cache & ALL feature Zustand stores on account switch
      await resetSessionState(queryClient);
      await queryClient.fetchQuery(authQueries.session());
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      await httpClient.post<void>('/api/v1/auth/logout', {});
    },
    onSuccess: async () => {
      await resetSessionState(queryClient);
      await queryClient.fetchQuery(authQueries.session());
    },
  });
}
