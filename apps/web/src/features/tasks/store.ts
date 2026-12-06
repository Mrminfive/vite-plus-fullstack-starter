import { create } from 'zustand';
import { registerStoreReset } from '@/shared/session/reset';

interface TasksUiState {
  draftTitle: string;
  selectedIds: readonly string[];
}

interface TasksUiStore extends TasksUiState {
  actions: {
    setDraftTitle: (value: string) => void;
    toggleSelected: (id: string) => void;
    removeSelected: (id: string) => void;
    clearSelected: () => void;
  };
}

const initialState: TasksUiState = {
  draftTitle: '',
  selectedIds: [],
};

const useTasksStore = create<TasksUiStore>()((set) => ({
  ...initialState,
  actions: {
    setDraftTitle: (draftTitle) => set({ draftTitle }),
    toggleSelected: (id) =>
      set((state) => ({
        selectedIds: state.selectedIds.includes(id)
          ? state.selectedIds.filter((item) => item !== id)
          : [...state.selectedIds, id],
      })),
    removeSelected: (id) =>
      set((state) => ({
        selectedIds: state.selectedIds.filter((item) => item !== id),
      })),
    clearSelected: () => set({ selectedIds: [] }),
  },
}));

registerStoreReset(() => useTasksStore.setState(initialState));

export const useTaskDraftTitle = () => useTasksStore((s) => s.draftTitle);
export const useSelectedTaskIds = () => useTasksStore((s) => s.selectedIds);
export const useTasksUiActions = () => useTasksStore((s) => s.actions);
