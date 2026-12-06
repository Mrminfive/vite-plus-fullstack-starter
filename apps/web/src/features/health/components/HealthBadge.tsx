import { useQuery } from '@tanstack/react-query';
import { healthQueries } from '../api/queries';

export function HealthBadge() {
  const { data, isLoading, isError } = useQuery(healthQueries.status());

  if (isLoading) {
    return <span className="badge">API: checking...</span>;
  }

  if (isError || !data) {
    return <span className="badge">API: offline</span>;
  }

  return (
    <span className="badge">
      API: {data.status} ({data.database})
    </span>
  );
}
