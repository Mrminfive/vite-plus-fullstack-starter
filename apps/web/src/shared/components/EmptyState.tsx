export interface EmptyStateProps {
  title: string;
  description?: string;
}

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <p style={{ margin: 0, fontWeight: 600 }}>{title}</p>
      {description && (
        <p className="meta" style={{ margin: '6px 0 0' }}>
          {description}
        </p>
      )}
    </div>
  );
}
