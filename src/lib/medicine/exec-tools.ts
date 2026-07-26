import { centsToAmount } from "@/lib/medicine/constants";
import {
  createOrder,
  getByAgentId,
  getMedicineById,
  searchMedicines,
} from "@/lib/medicine/repo";
import {
  orderMedicinesArgsSchema,
  searchMedicineArgsSchema,
} from "@/lib/medicine/tools";

export type MedicineToolCallResult = {
  content: Array<{ type: "text"; text: string }>;
};

function mcpStyleResult(data: Record<string, unknown>): MedicineToolCallResult {
  const text = JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

async function assertConfiguredConnector(agentId: string) {
  const connector = await getByAgentId(agentId);
  if (!connector) {
    throw new Error("Medicine connector is not configured for this agent");
  }
  return connector;
}

export async function executeMedicineTool(options: {
  agentId: string;
  toolName: string;
  args: unknown;
}): Promise<MedicineToolCallResult> {
  const { agentId, toolName, args } = options;

  switch (toolName) {
    case "search_medicine":
      return searchMedicineTool({ agentId, args });
    case "order_medicines":
      return orderMedicinesTool({ agentId, args });
    default:
      throw new Error(`Unknown Medicine tool: ${toolName}`);
  }
}

async function searchMedicineTool(options: {
  agentId: string;
  args: unknown;
}): Promise<MedicineToolCallResult> {
  const parsed = searchMedicineArgsSchema.safeParse(options.args ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(issue?.message ?? "Invalid search_medicine arguments");
  }

  const connector = await assertConfiguredConnector(options.agentId);

  const searchRequests =
    parsed.data.items && parsed.data.items.length > 0
      ? parsed.data.items
      : [
          {
            query: parsed.data.query!.trim(),
            quantity: parsed.data.quantity,
          },
        ];

  type ListedMedicine = {
    id: string;
    name: string;
    description: string;
    quantity: number;
    amount: number;
    requested_quantity?: number;
  };

  const byId = new Map<string, ListedMedicine>();

  for (const request of searchRequests) {
    const matches = await searchMedicines({
      connectorId: connector.id,
      query: request.query,
    });
    const best = pickBestMatch(matches, request.query);
    if (!best) continue;

    const existing = byId.get(best.id);
    const requested =
      request.quantity != null
        ? Math.min(request.quantity, Math.max(0, best.quantity))
        : existing?.requested_quantity;

    byId.set(best.id, {
      id: best.id,
      name: best.name,
      description: best.description,
      quantity: best.quantity,
      amount: centsToAmount(best.amountCents),
      ...(requested != null && requested > 0
        ? { requested_quantity: requested }
        : {}),
    });
  }

  const medicines = Array.from(byId.values());

  return mcpStyleResult({
    ok: true,
    store_label: connector.storeLabel,
    count: medicines.length,
    medicines,
  });
}

function pickBestMatch<
  T extends { name: string },
>(medicines: T[], query: string): T | null {
  if (medicines.length === 0) return null;
  const q = query.trim().toLowerCase();
  if (!q) return medicines[0];

  const exact = medicines.find((med) => med.name.trim().toLowerCase() === q);
  if (exact) return exact;

  const includes = medicines.find((med) => {
    const name = med.name.trim().toLowerCase();
    return name.includes(q) || q.includes(name);
  });
  return includes ?? medicines[0];
}

async function orderMedicinesTool(options: {
  agentId: string;
  args: unknown;
}): Promise<MedicineToolCallResult> {
  const parsed = orderMedicinesArgsSchema.safeParse(options.args ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(issue?.message ?? "Invalid order_medicines arguments");
  }

  const connector = await assertConfiguredConnector(options.agentId);

  const resolvedItems: Array<{
    medicineId: string;
    medicineName: string;
    quantity: number;
    unitAmountCents: number;
  }> = [];

  for (const item of parsed.data.items) {
    const medicine = await getMedicineById(item.medicine_id);
    if (!medicine || medicine.connectorId !== connector.id) {
      throw new Error(`Medicine not found: ${item.medicine_id}`);
    }
    if (medicine.quantity < item.quantity) {
      throw new Error(
        `Insufficient stock for "${medicine.name}" (available: ${medicine.quantity}, requested: ${item.quantity})`,
      );
    }
    resolvedItems.push({
      medicineId: medicine.id,
      medicineName: medicine.name,
      quantity: item.quantity,
      unitAmountCents: medicine.amountCents,
    });
  }

  const order = await createOrder({
    connectorId: connector.id,
    name: parsed.data.name,
    email: parsed.data.email,
    items: resolvedItems,
  });

  return mcpStyleResult({
    ok: true,
    order_id: order.id,
    status: order.status,
    name: order.name,
    email: order.email,
    created_at: order.createdAt.toISOString(),
    total_amount: centsToAmount(order.totalAmountCents),
    items: order.items.map((item) => ({
      medicine_id: item.medicineId,
      medicine_name: item.medicineName,
      quantity: item.quantity,
      unit_amount: centsToAmount(item.unitAmountCents),
      amount: centsToAmount(item.amountCents),
    })),
  });
}
