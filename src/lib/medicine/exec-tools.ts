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
  const medicines = await searchMedicines({
    connectorId: connector.id,
    query: parsed.data.query,
  });

  return mcpStyleResult({
    ok: true,
    store_label: connector.storeLabel,
    query: parsed.data.query,
    count: medicines.length,
    medicines: medicines.map((medicine) => ({
      id: medicine.id,
      name: medicine.name,
      description: medicine.description,
      quantity: medicine.quantity,
    })),
  });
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
    items: order.items.map((item) => ({
      medicine_id: item.medicineId,
      medicine_name: item.medicineName,
      quantity: item.quantity,
    })),
  });
}
