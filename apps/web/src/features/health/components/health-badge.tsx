import { Badge } from '@/shared/components/ui/badge';
import { useHealthStatus } from '../hooks/use-health-status';

export function HealthBadge() {
  const { isLoading, isOffline, status, database } = useHealthStatus();

  if (isLoading) {
    return <Badge variant="secondary">API: checking…</Badge>;
  }

  if (isOffline || !status || !database) {
    return <Badge variant="destructive">API: offline</Badge>;
  }

  return (
    <Badge variant="success">
      API: {status} ({database})
    </Badge>
  );
}
