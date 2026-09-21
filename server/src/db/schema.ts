import { sql } from "drizzle-orm"
import { boolean, date, index, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core"

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  passwordResetTokenHash: text("password_reset_token_hash"),
  passwordResetExpiresAt: timestamp("password_reset_expires_at", { withTimezone: true }),
  nickname: text("nickname"),
  language: text("language").notNull().default("fi"),
  timeFormat: text("time_format").notNull().default("24h"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const pets = pgTable("pets", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  species: text("species").notNull().default("lizard"),
  breed: text("breed"),
  age: numeric("age"),
  notes: text("notes"),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const petMembers = pgTable(
  "pet_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    petId: uuid("pet_id")
      .notNull()
      .references(() => pets.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    email: text("email"),
    role: text("role").notNull().default("owner"),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("pet_members_pet_id_idx").on(table.petId),
    index("pet_members_user_id_idx").on(table.userId),
    uniqueIndex("pet_members_pet_user_unique")
      .on(table.petId, table.userId)
      .where(sql`${table.userId} is not null`),
    uniqueIndex("pet_members_pet_email_unique")
      .on(table.petId, sql`lower(${table.email})`)
      .where(sql`${table.email} is not null`),
  ]
)

export const entries = pgTable(
  "entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    petId: uuid("pet_id")
      .notNull()
      .references(() => pets.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    food: text("food"),
    weight: numeric("weight"),
    length: numeric("length"),
    mood: text("mood"),
    notes: text("notes"),
    hasPooped: boolean("hasPooped").notNull().default(false),
    isShedding: boolean("isShedding").notNull().default(false),
    calciumGiven: boolean("calciumGiven").notNull().default(false),
    isBrumating: boolean("is_brumating").notNull().default(false),
    water: numeric("water").notNull().default("0"),
    vitaminGiven: boolean("vitaminGiven").notNull().default(false),
    calciumD3Given: boolean("calciumD3Given").notNull().default(false),
    medicationGiven: boolean("medicationGiven").notNull().default(false),
    medicationName: text("medicationName"),
    medicationDosage: text("medicationDosage"),
    careFlags: jsonb("care_flags").notNull().default({}),
    imagePaths: text("image_paths").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("entries_pet_id_date_idx").on(table.petId, table.date)]
)

export const foodGuide = pgTable("food_guide", {
  petId: uuid("pet_id")
    .primaryKey()
    .references(() => pets.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull().default(""),
  foodLists: jsonb("food_lists").notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})
