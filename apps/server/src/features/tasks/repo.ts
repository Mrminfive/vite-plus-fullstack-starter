import type { TaskStatus, UpdateTaskBody } from '@repo/contracts/tasks';
import type { DbExecutor, PgDb } from '@repo/db/client';
import { and, count, desc, eq, ilike } from 'drizzle-orm';
import { tasksTable, type TaskRow } from './db/schema';
import type { NormalizedTaskListQuery, TaskEntity } from './domain';

export interface StoredTaskWithIdempotency extends TaskEntity {
  readonly idempotencyPayloadHash: string | null;
}

export interface TaskListPage {
  readonly items: TaskEntity[];
  readonly total: number;
}

export interface InsertTaskRecordInput {
  readonly title: string;
  readonly status: TaskStatus;
  readonly createdByUserId: string;
  readonly idempotencyKey: string | null;
  readonly idempotencyPayloadHash: string | null;
}

/**
 * 纯持久化仓储层：仅负责 SQL 读写与行锁，不承载业务规则、不抛领域/HTTP 错误、不自行开启事务。
 */
export interface TasksRepo {
  listPage(query: NormalizedTaskListQuery, executor?: DbExecutor): Promise<TaskListPage>;
  findById(id: string, executor?: DbExecutor): Promise<TaskEntity | null>;
  findByIdForUpdate(id: string, executor: DbExecutor): Promise<TaskEntity | null>;
  insertIfNotConflicted(
    input: InsertTaskRecordInput,
    executor: DbExecutor,
  ): Promise<TaskEntity | null>;
  findByUserIdempotencyKey(
    createdByUserId: string,
    idempotencyKey: string,
    executor: DbExecutor,
  ): Promise<StoredTaskWithIdempotency | null>;
  updateById(id: string, input: UpdateTaskBody, executor: DbExecutor): Promise<TaskEntity | null>;
  deleteById(id: string, executor: DbExecutor): Promise<Pick<TaskEntity, 'id' | 'title'> | null>;
}

function toTaskEntity(row: TaskRow): TaskEntity {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createTasksRepo(defaultDb: PgDb): TasksRepo {
  return {
    async listPage(query, executor = defaultDb) {
      const conditions = [];
      if (query.status) {
        conditions.push(eq(tasksTable.status, query.status));
      }
      if (query.q) {
        conditions.push(ilike(tasksTable.title, `%${query.q}%`));
      }
      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const [rows, countRows] = await Promise.all([
        executor
          .select()
          .from(tasksTable)
          .where(whereClause)
          .orderBy(desc(tasksTable.createdAt))
          .limit(query.limit)
          .offset(query.offset),
        executor.select({ total: count() }).from(tasksTable).where(whereClause),
      ]);

      return {
        items: rows.map(toTaskEntity),
        total: Number(countRows[0]?.total ?? 0),
      };
    },

    async findById(id, executor = defaultDb) {
      const [row] = await executor.select().from(tasksTable).where(eq(tasksTable.id, id)).limit(1);
      return row ? toTaskEntity(row) : null;
    },

    async findByIdForUpdate(id, executor) {
      const [row] = await executor
        .select()
        .from(tasksTable)
        .where(eq(tasksTable.id, id))
        .for('update')
        .limit(1);
      return row ? toTaskEntity(row) : null;
    },

    async insertIfNotConflicted(input, executor) {
      const inserted = await executor
        .insert(tasksTable)
        .values({
          title: input.title,
          status: input.status,
          createdByUserId: input.createdByUserId,
          idempotencyKey: input.idempotencyKey,
          idempotencyPayloadHash: input.idempotencyPayloadHash,
        })
        .onConflictDoNothing({
          target: [tasksTable.createdByUserId, tasksTable.idempotencyKey],
        })
        .returning();

      const first = inserted[0];
      return first ? toTaskEntity(first) : null;
    },

    async findByUserIdempotencyKey(createdByUserId, idempotencyKey, executor) {
      const [row] = await executor
        .select()
        .from(tasksTable)
        .where(
          and(
            eq(tasksTable.createdByUserId, createdByUserId),
            eq(tasksTable.idempotencyKey, idempotencyKey),
          ),
        )
        .limit(1);
      if (!row) {
        return null;
      }
      return {
        ...toTaskEntity(row),
        idempotencyPayloadHash: row.idempotencyPayloadHash,
      };
    },

    async updateById(id, input, executor) {
      const [updated] = await executor
        .update(tasksTable)
        .set({
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          updatedAt: new Date(),
        })
        .where(eq(tasksTable.id, id))
        .returning();
      return updated ? toTaskEntity(updated) : null;
    },

    async deleteById(id, executor) {
      const [deleted] = await executor
        .delete(tasksTable)
        .where(eq(tasksTable.id, id))
        .returning({ id: tasksTable.id, title: tasksTable.title });
      return deleted ?? null;
    },
  };
}
