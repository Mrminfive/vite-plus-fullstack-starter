import {
  CreateTaskBodySchema,
  TaskSchema,
  UpdateTaskBodySchema,
  type CreateTaskBody,
  type UpdateTaskBody,
} from '@repo/contracts/tasks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { httpClient } from '../../../shared/api/http-client';
import { tasksKeys } from './queries';

export function useCreateTaskMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateTaskBody) => {
      const payload = CreateTaskBodySchema.parse(input);
      const raw = await httpClient.post<unknown>('/api/v1/tasks', payload, {
        headers: payload.idempotencyKey ? { 'Idempotency-Key': payload.idempotencyKey } : undefined,
      });
      return TaskSchema.parse(raw);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: tasksKeys.lists() });
    },
  });
}

export function useUpdateTaskMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: { id: string; body: UpdateTaskBody }) => {
      const payload = UpdateTaskBodySchema.parse(params.body);
      const raw = await httpClient.patch<unknown>(`/api/v1/tasks/${params.id}`, payload);
      return TaskSchema.parse(raw);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: tasksKeys.lists() });
    },
  });
}

export function useDeleteTaskMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await httpClient.delete(`/api/v1/tasks/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: tasksKeys.lists() });
    },
  });
}
