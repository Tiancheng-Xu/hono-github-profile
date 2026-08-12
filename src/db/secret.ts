import { z } from "zod";

const secretSchema = z.object({
  host: z.string().min(1),
  port: z.coerce.number().int().positive().default(5432),
  username: z.string().min(1),
  password: z.string().min(1),
  dbname: z.string().min(1),
});

export type DatabaseSecret = z.input<typeof secretSchema>;

export function databaseUrlFromSecret(value: unknown) {
  const parsed = secretSchema.safeParse(value);
  if (!parsed.success) throw new Error("Database secret is incomplete");
  const { host, port, username, password, dbname } = parsed.data;
  return `postgres://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(dbname)}?sslmode=require`;
}
