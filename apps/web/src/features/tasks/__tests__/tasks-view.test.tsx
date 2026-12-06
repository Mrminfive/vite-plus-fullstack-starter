import type { Task } from '@repo/contracts/tasks';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vite-plus/test';
import { TasksView, type TasksViewProps } from '../components/tasks-view';

const SAMPLE_TASK: Task = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Decouple view from server data flow',
  status: 'todo',
  createdByUserId: '00000000-0000-4000-8000-000000000001',
  createdByName: 'Alice (Admin)',
  createdAt: '2026-12-06T12:00:00.000Z',
  updatedAt: '2026-12-06T12:00:00.000Z',
};

function makeProps(overrides: Partial<TasksViewProps> = {}): TasksViewProps {
  return {
    currentUserName: 'Alice (Admin)',
    tasks: [SAMPLE_TASK],
    total: 1,
    isLoading: false,
    errorMessage: null,
    isCreating: false,
    draftTitle: '',
    selectedIds: [],
    filters: {},
    onFiltersChange: vi.fn<TasksViewProps['onFiltersChange']>(),
    onDraftTitleChange: vi.fn<TasksViewProps['onDraftTitleChange']>(),
    onSubmitDraft: vi.fn<TasksViewProps['onSubmitDraft']>(),
    onAdvanceStatus: vi.fn<TasksViewProps['onAdvanceStatus']>(),
    onDeleteTask: vi.fn<TasksViewProps['onDeleteTask']>(),
    onToggleSelected: vi.fn<TasksViewProps['onToggleSelected']>(),
    onClearSelected: vi.fn<TasksViewProps['onClearSelected']>(),
    ...overrides,
  };
}

describe('TasksView pure presentation component', () => {
  it('disables write controls for unauthenticated visitors', () => {
    render(<TasksView {...makeProps({ currentUserName: null })} />);

    expect(screen.getByLabelText('New task title')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add Task' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'todo' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
  });

  it('delegates user intents through props callbacks and debounces search input', async () => {
    const user = userEvent.setup();
    const props = makeProps({ draftTitle: 'New item' });
    render(<TasksView {...props} />);

    await user.click(screen.getByRole('button', { name: 'Add Task' }));
    expect(props.onSubmitDraft).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('checkbox'));
    expect(props.onToggleSelected).toHaveBeenCalledWith(SAMPLE_TASK.id);

    await user.click(screen.getByRole('button', { name: 'todo' }));
    expect(props.onAdvanceStatus).toHaveBeenCalledWith(SAMPLE_TASK);

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(props.onDeleteTask).toHaveBeenCalledWith(SAMPLE_TASK);

    await user.type(screen.getByLabelText('Search tasks'), 'Decouple');
    expect(props.onFiltersChange).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(props.onFiltersChange).toHaveBeenCalledWith({
        status: undefined,
        q: 'Decouple',
      });
    });
  });
});
