import { db } from "@/db/client";
import { users } from "@/db/schema";

const publicColumns = { id: true, name: true, email: true } as const;

export const usersRepository = {
  findByEmail: (email: string) => db.query.users.findFirst({
    where: (users, { eq }) => eq(users.email, email),
  }),
  findPublicById: (id: string) => db.query.users.findFirst({
    where: (users, { eq }) => eq(users.id, id),
    columns: publicColumns,
  }),
  upsert: (user: typeof users.$inferInsert) =>
    db.insert(users)
      .values(user)
      .onConflictDoUpdate({
        target: users.email,
        set: { name: user.name, passwordHash: user.passwordHash, updatedAt: new Date() },
      })
      .returning({ id: users.id, email: users.email }),
};
