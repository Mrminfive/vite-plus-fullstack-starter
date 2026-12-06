import type { UserSummary } from '@repo/contracts/auth';
import { describe, expect, it } from 'vite-plus/test';
import { DomainError } from '../../../shared/errors';
import {
  computeCreatePayloadHash,
  decideUpdateEvents,
  normalizeTaskListQuery,
  type TaskEntity,
} from '../domain';
import { assertCanMutateTask, canMutateTask } from '../policy';

const ALICE_ADMIN: UserSummary = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Alice (Admin)',
  role: 'admin',
};

const BOB_MEMBER: UserSummary = {
  id: '00000000-0000-4000-8000-000000000002',
  name: 'Bob (Member)',
  role: 'member',
};

const ALICE_TASK: TaskEntity = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Pure domain test',
  status: 'todo',
  createdByUserId: ALICE_ADMIN.id,
  createdAt: '2026-12-06T12:00:00.000Z',
  updatedAt: '2026-12-06T12:00:00.000Z',
};

describe('Tasks pure domain rules & authorization policy', () => {
  it('normalizes list query defaults and clamps bounds', () => {
    expect(normalizeTaskListQuery({})).toEqual({
      status: undefined,
      q: undefined,
      limit: 20,
      offset: 0,
    });
    expect(normalizeTaskListQuery({ limit: 500, offset: -5 })).toEqual({
      status: undefined,
      q: undefined,
      limit: 100,
      offset: 0,
    });
  });

  it('produces deterministic payload hashes and emits completed event only on real transition', () => {
    expect(computeCreatePayloadHash('Task A', 'todo')).toBe(
      computeCreatePayloadHash('Task A', 'todo'),
    );
    expect(computeCreatePayloadHash('Task A', 'todo')).not.toBe(
      computeCreatePayloadHash('Task B', 'todo'),
    );

    const completed = { ...ALICE_TASK, status: 'done' as const };
    expect(decideUpdateEvents('in_progress', completed)).toHaveLength(1);
    expect(decideUpdateEvents('done', completed)).toHaveLength(0);
    expect(decideUpdateEvents('todo', { ...ALICE_TASK, status: 'in_progress' })).toHaveLength(0);
  });

  it('allows owner or admin to mutate task and rejects other members with DomainError(FORBIDDEN)', () => {
    expect(canMutateTask(ALICE_ADMIN, ALICE_TASK)).toBe(true);
    expect(canMutateTask(ALICE_ADMIN, { createdByUserId: BOB_MEMBER.id })).toBe(true);
    expect(canMutateTask(BOB_MEMBER, { createdByUserId: BOB_MEMBER.id })).toBe(true);
    expect(canMutateTask(BOB_MEMBER, ALICE_TASK)).toBe(false);

    expect(() => assertCanMutateTask(BOB_MEMBER, ALICE_TASK)).toThrow(DomainError);
    expect(() => assertCanMutateTask(BOB_MEMBER, ALICE_TASK)).toThrow(
      expect.objectContaining({ code: 'FORBIDDEN' }),
    );
  });
});
