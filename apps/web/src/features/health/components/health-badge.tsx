import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/shared/components/ui/badge';
import { healthQueries } from '../api/queries';

export function HealthBadge() {
  const { data, isLoading, isError } = useQuery(healthQueries.status());

  if (isLoading) {
    return <Badge variant="secondary">API: checking…</Badge>;
  }

  if (isError || !data) {
    return <Badge variant="destructive">API: offline</Badge>;
  }

  return (
    <Badge variant="success">
      API: {data.status} ({data.database})
    </Badge>
  );
}
