import {
  pgTable,
  text,
  integer,
  jsonb,
  boolean,
  timestamp,
  primaryKey,
} from "drizzle-orm/pg-core";
import type { Turn } from "../lib/cast";
export const debates = pgTable("debates", {
  id: text().primaryKey(),
  topic: text().notNull(),
  order: jsonb().$type<number[]>().notNull(),
  chaos: boolean().notNull(),
  demo: boolean().notNull(),
  turns: jsonb().$type<Turn[]>().notNull().default([]),
  done: boolean().notNull().default(false),
  views: integer().notNull().default(0),
  visitor: text().notNull(),
  created: timestamp().notNull().defaultNow(),
  busyUntil: timestamp().notNull().defaultNow(),
});
export const votes = pgTable(
  "votes",
  {
    id: text()
      .notNull()
      .references(() => debates.id),
    voter: text().notNull(),
    choice: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.id, t.voter] })],
);
