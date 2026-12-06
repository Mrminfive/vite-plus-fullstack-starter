import { useQuery } from '@tanstack/react-query';
import { useToastActions } from '../../../shared/stores/toast';
import { useLogoutMutation, useSwitchUserMutation } from '../api/mutations';
import { authQueries } from '../api/queries';

export function UserSwitcher() {
  const { data } = useQuery(authQueries.session());
  const switchUser = useSwitchUserMutation();
  const logout = useLogoutMutation();
  const { push } = useToastActions();

  const currentUserId = data?.user?.id ?? '';

  return (
    <div className="row">
      <select
        aria-label="Current user"
        className="select"
        value={currentUserId}
        disabled={switchUser.isPending || logout.isPending}
        onChange={(e) => {
          const nextId = e.target.value;
          if (!nextId) {
            logout.mutate(undefined, {
              onSuccess: () => push({ tone: 'info', message: 'Signed out' }),
            });
            return;
          }
          switchUser.mutate(nextId, {
            onSuccess: (user) => push({ tone: 'success', message: `Switched to ${user.name}` }),
          });
        }}
      >
        <option value="">Signed out</option>
        {data?.availableDemoUsers.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name}
          </option>
        ))}
      </select>
    </div>
  );
}
