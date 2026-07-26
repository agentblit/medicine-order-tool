import { and, asc, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import { MEDICINE_ANONYMOUS_USER_ID } from "@/lib/medicine/constants";
import {
  medicineConnectors,
  medicineMedicines,
  medicineOrderItems,
  medicineOrders,
  type MedicineConnectorRow,
  type MedicineOrderItemRow,
  type MedicineOrderRow,
  type MedicineRow,
} from "@/lib/medicine/schema";
import { db } from "@/lib/db/client";

export type MedicineConnectorWithMedicines = MedicineConnectorRow & {
  medicines: MedicineRow[];
};

export type MedicineOrderWithItems = MedicineOrderRow & {
  items: MedicineOrderItemRow[];
};

export async function getByAgentId(agentId: string) {
  const rows = await db
    .select()
    .from(medicineConnectors)
    .where(eq(medicineConnectors.agentId, agentId))
    .limit(1);
  return rows[0] ?? null;
}

export async function listConnectorsByUserId(userId: string) {
  return db
    .select()
    .from(medicineConnectors)
    .where(eq(medicineConnectors.userId, userId))
    .orderBy(
      asc(medicineConnectors.storeLabel),
      asc(medicineConnectors.agentId),
    );
}

export async function upsert(options: {
  agentId: string;
  userId: string;
  storeLabel: string;
}): Promise<MedicineConnectorRow> {
  const inserted = await db
    .insert(medicineConnectors)
    .values({
      agentId: options.agentId,
      userId: options.userId,
      storeLabel: options.storeLabel.trim(),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [medicineConnectors.agentId],
      set: {
        storeLabel: options.storeLabel.trim(),
        updatedAt: new Date(),
      },
      where: eq(medicineConnectors.userId, options.userId),
    })
    .returning();

  return inserted[0];
}

export async function deleteConnectorByAgentId(agentId: string) {
  const deleted = await db
    .delete(medicineConnectors)
    .where(eq(medicineConnectors.agentId, agentId))
    .returning({ id: medicineConnectors.id });
  return deleted[0] ?? null;
}

export async function listMedicines(connectorId: string) {
  return db
    .select()
    .from(medicineMedicines)
    .where(eq(medicineMedicines.connectorId, connectorId))
    .orderBy(asc(medicineMedicines.name));
}

export async function searchMedicines(options: {
  connectorId: string;
  query: string;
}) {
  const pattern = `%${options.query.trim()}%`;
  return db
    .select()
    .from(medicineMedicines)
    .where(
      and(
        eq(medicineMedicines.connectorId, options.connectorId),
        ilike(medicineMedicines.name, pattern),
      ),
    )
    .orderBy(asc(medicineMedicines.name));
}

export async function getMedicineById(medicineId: string) {
  const rows = await db
    .select()
    .from(medicineMedicines)
    .where(eq(medicineMedicines.id, medicineId))
    .limit(1);
  return rows[0] ?? null;
}

export async function getMedicineForAgent(options: {
  agentId: string;
  medicineId: string;
}) {
  const rows = await db
    .select({
      medicine: medicineMedicines,
      connector: medicineConnectors,
    })
    .from(medicineMedicines)
    .innerJoin(
      medicineConnectors,
      eq(medicineMedicines.connectorId, medicineConnectors.id),
    )
    .where(
      and(
        eq(medicineMedicines.id, options.medicineId),
        eq(medicineConnectors.agentId, options.agentId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function createMedicine(options: {
  connectorId: string;
  name: string;
  description?: string | null;
  quantity: number;
  amountCents: number;
}) {
  const inserted = await db
    .insert(medicineMedicines)
    .values({
      connectorId: options.connectorId,
      name: options.name.trim(),
      description: options.description?.trim() ?? "",
      quantity: options.quantity,
      amountCents: options.amountCents,
      updatedAt: new Date(),
    })
    .returning();
  return inserted[0];
}

export async function updateMedicine(options: {
  medicineId: string;
  name: string;
  description?: string | null;
  quantity: number;
  amountCents: number;
}) {
  const updated = await db
    .update(medicineMedicines)
    .set({
      name: options.name.trim(),
      description: options.description?.trim() ?? "",
      quantity: options.quantity,
      amountCents: options.amountCents,
      updatedAt: new Date(),
    })
    .where(eq(medicineMedicines.id, options.medicineId))
    .returning();
  return updated[0] ?? null;
}

export async function deleteMedicine(medicineId: string) {
  const deleted = await db
    .delete(medicineMedicines)
    .where(eq(medicineMedicines.id, medicineId))
    .returning({ id: medicineMedicines.id });
  return deleted[0] ?? null;
}

export async function getConnectorWithMedicines(agentId: string) {
  const connector = await getByAgentId(agentId);
  if (!connector) {
    return null;
  }

  const medicines = await listMedicines(connector.id);
  return {
    ...connector,
    medicines,
  } satisfies MedicineConnectorWithMedicines;
}

export async function createOrder(options: {
  connectorId: string;
  name: string;
  email: string;
  userId?: string;
  items: Array<{
    medicineId: string;
    medicineName: string;
    quantity: number;
    unitAmountCents: number;
  }>;
}): Promise<MedicineOrderWithItems> {
  return db.transaction(async (tx) => {
    for (const item of options.items) {
      const updated = await tx
        .update(medicineMedicines)
        .set({
          quantity: sql`${medicineMedicines.quantity} - ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(medicineMedicines.id, item.medicineId),
            eq(medicineMedicines.connectorId, options.connectorId),
            sql`${medicineMedicines.quantity} >= ${item.quantity}`,
          ),
        )
        .returning({ id: medicineMedicines.id });

      if (!updated[0]) {
        throw new Error(
          `Insufficient stock for medicine "${item.medicineName}"`,
        );
      }
    }

    const lineItems = options.items.map((item) => ({
      medicineId: item.medicineId,
      medicineName: item.medicineName,
      quantity: item.quantity,
      unitAmountCents: item.unitAmountCents,
      amountCents: item.unitAmountCents * item.quantity,
    }));
    const totalAmountCents = lineItems.reduce(
      (sum, item) => sum + item.amountCents,
      0,
    );

    const insertedOrders = await tx
      .insert(medicineOrders)
      .values({
        connectorId: options.connectorId,
        name: options.name.trim(),
        email: options.email.trim().toLowerCase(),
        userId: options.userId ?? MEDICINE_ANONYMOUS_USER_ID,
        status: "confirmed",
        totalAmountCents,
        updatedAt: new Date(),
      })
      .returning();

    const order = insertedOrders[0];

    const items = await tx
      .insert(medicineOrderItems)
      .values(
        lineItems.map((item) => ({
          orderId: order.id,
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          quantity: item.quantity,
          unitAmountCents: item.unitAmountCents,
          amountCents: item.amountCents,
        })),
      )
      .returning();

    return { ...order, items };
  });
}

export async function listOrdersForConnector(options: {
  connectorId: string;
  email?: string;
}): Promise<MedicineOrderWithItems[]> {
  const conditions = [eq(medicineOrders.connectorId, options.connectorId)];
  if (options.email) {
    conditions.push(
      eq(medicineOrders.email, options.email.trim().toLowerCase()),
    );
  }

  const orders = await db
    .select()
    .from(medicineOrders)
    .where(and(...conditions))
    .orderBy(desc(medicineOrders.createdAt));

  if (orders.length === 0) {
    return [];
  }

  const orderIds = orders.map((order) => order.id);
  const items = await db
    .select()
    .from(medicineOrderItems)
    .where(inArray(medicineOrderItems.orderId, orderIds))
    .orderBy(asc(medicineOrderItems.medicineName));

  const itemsByOrder = new Map<string, MedicineOrderItemRow[]>();
  for (const item of items) {
    const existing = itemsByOrder.get(item.orderId) ?? [];
    existing.push(item);
    itemsByOrder.set(item.orderId, existing);
  }

  return orders.map((order) => ({
    ...order,
    items: itemsByOrder.get(order.id) ?? [],
  }));
}
