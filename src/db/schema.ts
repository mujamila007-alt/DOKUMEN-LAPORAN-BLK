import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { DocumentContent } from "@/lib/document-types";

export const folders = pgTable("folders", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  color: text("color").notNull().default("#3157d5"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    folderId: uuid("folder_id").references(() => folders.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    documentNumber: text("document_number").notNull().default(""),
    summary: text("summary").notNull().default(""),
    content: jsonb("content").$type<DocumentContent>().notNull(),
    plainText: text("plain_text").notNull().default(""),
    category: text("category").notNull().default("Laporan Umum"),
    status: text("status").notNull().default("draft"),
    reportDate: date("report_date").notNull().defaultNow(),
    author: text("author").notNull().default("Administrator"),
    department: text("department").notNull().default("Sekretariat"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    isFavorite: boolean("is_favorite").notNull().default(false),
    isArchived: boolean("is_archived").notNull().default(false),
    pageSize: text("page_size").notNull().default("A4"),
    orientation: text("orientation").notNull().default("portrait"),
    wordCount: integer("word_count").notNull().default(0),
    characterCount: integer("character_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("documents_updated_at_idx").on(table.updatedAt),
    index("documents_folder_id_idx").on(table.folderId),
  ],
);

export const documentVersions = pgTable(
  "document_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    content: jsonb("content").$type<DocumentContent>().notNull(),
    plainText: text("plain_text").notNull().default(""),
    wordCount: integer("word_count").notNull().default(0),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("document_versions_document_id_idx").on(table.documentId)],
);

export const activities = pgTable("activities", {
  id: uuid("id").primaryKey().defaultRandom(),
  documentId: uuid("document_id").references(() => documents.id, { onDelete: "cascade" }),
  action: text("action").notNull(),
  detail: text("detail").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DocumentRow = typeof documents.$inferSelect;
export type FolderRow = typeof folders.$inferSelect;
export type VersionRow = typeof documentVersions.$inferSelect;
export type ActivityRow = typeof activities.$inferSelect;
