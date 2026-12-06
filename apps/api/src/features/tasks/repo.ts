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

export interface TasksRepo {
  list(filters: TaskListSearch): Promise<StoredTask[]>;
  findById(id: string): Promise<StoredTask | null>;
  create(input: CreateTaskBody & { createdByUserId: string }): Promise<{
    task: StoredTask;
    created: boolean;
  }>;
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
      // Atomic PostgreSQL transaction: write task + append domain event into shared.outbox_events
      return db.transaction(async (tx) => {
        const txDb = tx as unknown as PgDb;
        const inserted = await txDb
          .insert(tasksTable)
          .values({
            title: input.title,
            status: input.status,
            createdByUserId: input.createdByUserId,
            idempotencyKey: input.idempotencyKey ?? null,
          })
          .onConflictDoNothing({ target: tasksTable.idempotencyKey })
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
          return { task, created: true };
        }

        if (input.idempotencyKey) {
          const [existing] = await txDb
            .select()
            .from(tasksTable)
            .where(eq(tasksTable.idempotencyKey, input.idempotencyKey))
            .limit(1);
          if (existing) {
            return { task: toStoredTask(existing), created: false };
          }
        }

        throw new Error('Failed to create task');
      });
    },

    async update(id, input) {
      return db.transaction(async (tx) => {
        const txDb = tx as unknown as PgDb;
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
        if (input.status === 'done') {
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
      const deleted = await db
        .delete(tasksTable)
        .where(eq(tasksTable.id, id))
        .returning({ id: tasksTable.id });
      return deleted.length > 0;
    },
  };
}
