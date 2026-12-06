import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vite-plus/test';
import { resetAllClientStores } from '../shared/session/reset';

afterEach(() => {
  cleanup();
  resetAllClientStores();
});
