import type { CreateTaskBody, Task, TaskListSearch, UpdateTaskBody } from '@repo/contracts/tasks';
import type { PgDb } from '@repo/db/client';
import { and, desc, eq, ilike } from 'drizzle-orm';
import { tasksTable, type TaskRow } from './db/schema';

export interface TasksRepo {
  list(filters: TaskListSearch): Promise<Task[]>;
  findById(id: string): Promise<Task | null>;
  create(input: CreateTaskBody): Promise<{ task: Task; created: boolean }>;
  update(id: string, input: UpdateTaskBody): Promise<Task | null>;
  remove(id: string): Promise<boolean>;
}

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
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

      return rows.map(toTask);
    },

    async findById(id) {
      const [row] = await db.select().from(tasksTable).where(eq(tasksTable.id, id)).limit(1);
      return row ? toTask(row) : null;
    },

    async create(input) {
      const inserted = await db
        .insert(tasksTable)
        .values({
          title: input.title,
          status: input.status,
          idempotencyKey: input.idempotencyKey ?? null,
        })
        .onConflictDoNothing({ target: tasksTable.idempotencyKey })
        .returning();

      const first = inserted[0];
      if (first) {
        return { task: toTask(first), created: true };
      }

      if (input.idempotencyKey) {
        const [existing] = await db
          .select()
          .from(tasksTable)
          .where(eq(tasksTable.idempotencyKey, input.idempotencyKey))
          .limit(1);
        if (existing) {
          return { task: toTask(existing), created: false };
        }
      }

      throw new Error('Failed to create task');
    },

    async update(id, input) {
      const [updated] = await db
        .update(tasksTable)
        .set({
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          updatedAt: new Date(),
        })
        .where(eq(tasksTable.id, id))
        .returning();

      return updated ? toTask(updated) : null;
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
