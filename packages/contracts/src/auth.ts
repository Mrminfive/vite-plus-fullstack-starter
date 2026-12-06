import { z } from 'zod';

export const UserRoleSchema = z.enum(['member', 'admin']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const UserSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(80),
  role: UserRoleSchema,
});
export type UserSummary = z.infer<typeof UserSummarySchema>;

export const AuthSessionResponseSchema = z.object({
  user: UserSummarySchema.nullable(),
  availableDemoUsers: z.array(UserSummarySchema),
});
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>;

export const SwitchUserBodySchema = z.object({
  userId: z.string().uuid(),
});
export type SwitchUserBody = z.infer<typeof SwitchUserBodySchema>;
