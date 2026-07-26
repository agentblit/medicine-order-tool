import {
  index,
  integer,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const medicineSchema = pgSchema("medicine");

export const medicineConnectors = medicineSchema.table(
  "connectors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agentId: varchar("agent_id", { length: 10 }).notNull().unique(),
    userId: varchar("user_id", { length: 255 }).notNull(),
    storeLabel: varchar("store_label", { length: 100 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("medicine_connectors_agent_id_idx").on(t.agentId),
    index("medicine_connectors_user_id_idx").on(t.userId),
  ],
);

export const medicineMedicines = medicineSchema.table(
  "medicines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    connectorId: uuid("connector_id")
      .notNull()
      .references(() => medicineConnectors.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description").notNull().default(""),
    quantity: integer("quantity").notNull().default(0),
    /** Unit price in minor currency units (cents). */
    amountCents: integer("amount_cents").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("medicine_medicines_connector_name_uidx").on(
      t.connectorId,
      t.name,
    ),
    index("medicine_medicines_connector_id_idx").on(t.connectorId),
  ],
);

export const medicineOrders = medicineSchema.table(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    connectorId: uuid("connector_id")
      .notNull()
      .references(() => medicineConnectors.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    userId: varchar("user_id", { length: 64 }).notNull().default("anonymous"),
    status: varchar("status", { length: 20 }).notNull().default("confirmed"),
    /** Order total in minor currency units (cents). */
    totalAmountCents: integer("total_amount_cents").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("medicine_orders_connector_id_idx").on(t.connectorId),
    index("medicine_orders_email_idx").on(t.email),
  ],
);

export const medicineOrderItems = medicineSchema.table(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => medicineOrders.id, { onDelete: "cascade" }),
    medicineId: uuid("medicine_id")
      .notNull()
      .references(() => medicineMedicines.id, { onDelete: "restrict" }),
    medicineName: varchar("medicine_name", { length: 255 }).notNull(),
    quantity: integer("quantity").notNull(),
    /** Unit price snapshot in cents at order time. */
    unitAmountCents: integer("unit_amount_cents").notNull().default(0),
    /** Line total in cents (quantity * unitAmountCents). */
    amountCents: integer("amount_cents").notNull().default(0),
  },
  (t) => [
    index("medicine_order_items_order_id_idx").on(t.orderId),
    index("medicine_order_items_medicine_id_idx").on(t.medicineId),
  ],
);

export type MedicineConnectorRow = typeof medicineConnectors.$inferSelect;
export type MedicineRow = typeof medicineMedicines.$inferSelect;
export type MedicineOrderRow = typeof medicineOrders.$inferSelect;
export type MedicineOrderItemRow = typeof medicineOrderItems.$inferSelect;
