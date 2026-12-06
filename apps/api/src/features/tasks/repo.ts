import { createHash } from 'node:crypto';
import type {
  CreateTaskBody,
  TaskListSearch,
  TaskStatus,
  UpdateTaskBody,
} from '@repo/contracts/tasks';
import type { PgDb } from '@repo/db/client';
import { appendOutboxEvent } from '@repo/db/outbox';
import { and, desc, eq, ilike } from 'drizzle-orm';
import { tasksTable, type TaskRow } from './db/schema';

export interface StoredTask {
  id: string;
  title: string;
  status: TaskStatus;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export type CreateTaskResult =
  | { kind: 'created'; task: StoredTask }
  | { kind: 'replayed'; task: StoredTask }
  | { kind: 'conflict' };

export interface TasksRepo {
  list(filters: TaskListSearch): Promise<StoredTask[]>;
  findById(id: string): Promise<StoredTask | null>;
  create(input: CreateTaskBody & { createdByUserId: string }): Promise<CreateTaskResult>;
  update(id: string, input: UpdateTaskBody): Promise<StoredTask | null>;
  remove(id: string): Promise<boolean>;
}

function toStoredTask(row: TaskRow): StoredTask {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function hashCreatePayload(title: string, status: TaskStatus): string {
  return createHash('sha256').update(JSON.stringify({ title, status })).digest('hex');
}

export function createTasksRepo(db: PgDb): TasksRepo {
  return {
    async list(filters) {
      const conditions = [];
      if (filters.status) {
        conditions.push(eq(tasksTable.status, filters.status));
      }
      if (filters.q) {
        conditions.push(ilike(tasksTable.title, `%${filters.q}%`));
      }

      const rows = await db
        .select()
        .from(tasksTable)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(tasksTable.createdAt));

      return rows.map(toStoredTask);
    },

    async findById(id) {
      const [row] = await db.select().from(tasksTable).where(eq(tasksTable.id, id)).limit(1);
      return row ? toStoredTask(row) : null;
    },

    async create(input) {
      const payloadHash = input.idempotencyKey
        ? hashCreatePayload(input.title, input.status)
        : null;

      // 在同一 PostgreSQL 事务中原子写入任务并追加领域事件到 shared.outbox_events
      return db.transaction(async (tx) => {
        const txDb = tx as unknown as PgDb;
        const inserted = await txDb
          .insert(tasksTable)
          .values({
            title: input.title,
            status: input.status,
            createdByUserId: input.createdByUserId,
            idempotencyKey: input.idempotencyKey ?? null,
            idempotencyPayloadHash: payloadHash,
          })
          .onConflictDoNothing({
            target: [tasksTable.createdByUserId, tasksTable.idempotencyKey],
          })
          .returning();

        const first = inserted[0];
        if (first) {
          const task = toStoredTask(first);
          await appendOutboxEvent(txDb, {
            eventType: 'tasks.created',
            aggregateId: task.id,
            payload: {
              taskId: task.id,
              title: task.title,
              createdByUserId: task.createdByUserId,
            },
          });
          return { kind: 'created', task };
        }

        if (input.idempotencyKey) {
          const [existing] = await txDb
            .select()
            .from(tasksTable)
            .where(
              and(
                eq(tasksTable.createdByUserId, input.createdByUserId),
                eq(tasksTable.idempotencyKey, input.idempotencyKey),
              ),
            )
            .limit(1);
          if (existing) {
            if (existing.idempotencyPayloadHash !== payloadHash) {
              return { kind: 'conflict' };
            }
            return { kind: 'replayed', task: toStoredTask(existing) };
          }
        }

        throw new Error('Failed to create task');
      });
    },

    async update(id, input) {
      return db.transaction(async (tx) => {
        const txDb = tx as unknown as PgDb;
        const [previous] = await txDb
          .select({ status: tasksTable.status })
          .from(tasksTable)
          .where(eq(tasksTable.id, id))
          .for('update')
          .limit(1);

        if (!previous) {
          return null;
        }

        const [updated] = await txDb
          .update(tasksTable)
          .set({
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            updatedAt: new Date(),
          })
          .where(eq(tasksTable.id, id))
          .returning();

        if (!updated) {
          return null;
        }

        const task = toStoredTask(updated);
        // 仅当任务从非 done 真实跃迁至 done 时才追加完成事件，避免重复触发
        if (previous.status !== 'done' && task.status === 'done') {
          await appendOutboxEvent(txDb, {
            eventType: 'tasks.completed',
            aggregateId: task.id,
            payload: { taskId: task.id, title: task.title },
          });
        }
        return task;
      });
    },

    async remove(id) {
      return db.transaction(async (tx) => {
        const txDb = tx as unknown as PgDb;
        const [deleted] = await txDb
          .delete(tasksTable)
          .where(eq(tasksTable.id, id))
          .returning({ id: tasksTable.id, title: tasksTable.title });

        if (!deleted) {
          return false;
        }

        await appendOutboxEvent(txDb, {
          eventType: 'tasks.deleted',
          aggregateId: deleted.id,
          payload: { taskId: deleted.id, title: deleted.title },
        });
        return true;
      });
    },
  };
}
