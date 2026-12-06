import type { UserSummary } from '@repo/contracts/auth';
import type { PgDb } from '@repo/db/client';
import { asc, eq, inArray } from 'drizzle-orm';
import { usersTable, type UserRow } from './db/schema';

export interface AuthRepo {
  listAll(): Promise<UserSummary[]>;
  findById(id: string): Promise<UserSummary | null>;
  findByIds(ids: readonly string[]): Promise<Map<string, UserSummary>>;
}

function toUserSummary(row: UserRow): UserSummary {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
  };
}

export function createAuthRepo(db: PgDb): AuthRepo {
  return {
    async listAll() {
      const rows = await db.select().from(usersTable).orderBy(asc(usersTable.name));
      return rows.map(toUserSummary);
    },

    async findById(id) {
      const [row] = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
      return row ? toUserSummary(row) : null;
    },

    async findByIds(ids) {
      const uniqueIds = [...new Set(ids)];
      if (uniqueIds.length === 0) {
        return new Map();
      }
      const rows = await db.select().from(usersTable).where(inArray(usersTable.id, uniqueIds));
      return new Map(rows.map((row) => [row.id, toUserSummary(row)]));
    },
  };
}
