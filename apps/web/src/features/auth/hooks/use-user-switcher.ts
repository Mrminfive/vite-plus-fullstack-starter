import { useQuery } from '@tanstack/react-query';
import { useToastActions } from '@/shared/stores/toast';
import { useLogoutMutation, useSwitchUserMutation } from '../api/mutations';
import { authQueries } from '../api/queries';

export function useUserSwitcher() {
  const { data } = useQuery(authQueries.session());
  const switchUser = useSwitchUserMutation();
  const logout = useLogoutMutation();
  const { push } = useToastActions();

  const selectUser = (nextId: string) => {
    if (!nextId) {
      logout.mutate(undefined, {
        onSuccess: () => push({ tone: 'info', message: 'Signed out' }),
      });
      return;
    }
    switchUser.mutate(nextId, {
      onSuccess: (nextUser) => push({ tone: 'success', message: `Switched to ${nextUser.name}` }),
    });
  };

  return {
    currentUserId: data?.user?.id ?? '',
    availableDemoUsers: data?.availableDemoUsers ?? [],
    isPending: switchUser.isPending || logout.isPending,
    selectUser,
  };
}
