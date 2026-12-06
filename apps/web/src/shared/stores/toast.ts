import { create } from 'zustand';
import { registerStoreReset } from '../session/reset';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
}

interface ToastState {
  items: readonly ToastItem[];
}

interface ToastStore extends ToastState {
  actions: {
    push: (toast: Omit<ToastItem, 'id'>) => void;
    dismiss: (id: string) => void;
  };
}

const initialState: ToastState = {
  items: [],
};

let seq = 0;

/**
 * Global client UI infrastructure store (domain-free; registered with session reset).
 */
const useToastStore = create<ToastStore>()((set) => ({
  ...initialState,
  actions: {
    push: ({ tone, message }) =>
      set((state) => ({
        items: [...state.items.slice(-2), { id: `toast-${++seq}`, tone, message }],
      })),
    dismiss: (id) =>
      set((state) => ({
        items: state.items.filter((item) => item.id !== id),
      })),
  },
}));

registerStoreReset(() => useToastStore.setState(initialState));

export const useToasts = () => useToastStore((s) => s.items);
export const useToastActions = () => useToastStore((s) => s.actions);
