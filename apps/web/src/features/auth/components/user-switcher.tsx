import { useUserSwitcher } from '../hooks/use-user-switcher';

export function UserSwitcher() {
  const { currentUserId, availableDemoUsers, isPending, selectUser } = useUserSwitcher();

  return (
    <select
      aria-label="Current user"
      className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
      value={currentUserId}
      disabled={isPending}
      onChange={(e) => selectUser(e.target.value)}
    >
      <option value="">Signed out</option>
      {availableDemoUsers.map((user) => (
        <option key={user.id} value={user.id}>
          {user.name}
        </option>
      ))}
    </select>
  );
}
