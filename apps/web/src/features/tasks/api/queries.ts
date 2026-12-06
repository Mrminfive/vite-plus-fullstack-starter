import {
  TaskListResponseSchema,
  TaskListSearchSchema,
  type TaskListSearch,
} from '@repo/contracts/tasks';
import { queryOptions } from '@tanstack/react-query';
import { httpClient } from '../../../shared/api/http-client';

export const tasksKeys = {
  all: ['tasks'] as const,
  lists: () => [...tasksKeys.all, 'list'] as const,
  list: (filters: TaskListSearch) => [...tasksKeys.lists(), filters] as const,
};

export const tasksQueries = {
  list: (filters: TaskListSearch) =>
    queryOptions({
      queryKey: tasksKeys.list(filters),
      queryFn: async ({ signal }) => {
        const validated = TaskListSearchSchema.parse(filters);
        const raw = await httpClient.get<unknown>('/api/v1/tasks', {
          params: {
            status: validated.status,
            q: validated.q,
          },
          signal,
        });
        return TaskListResponseSchema.parse(raw);
      },
      staleTime: 15_000,
    }),
};
