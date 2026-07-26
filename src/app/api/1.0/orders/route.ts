import { NextResponse } from "next/server";
import { centsToAmount } from "@/lib/medicine/constants";
import {
  getByAgentId,
  listOrdersForConnector,
} from "@/lib/medicine/repo";
import { getOrdersArgsSchema } from "@/lib/medicine/tools";
import { requireAgentHeaders } from "@/lib/auth/http-connector-auth";

/**
 * GET /api/1.0/orders?email=...
 *
 * Lists orders for this agent. Optional email filters to one booker.
 * Requires X-Agentblit-Agent-Id.
 */
export async function GET(request: Request) {
  let agentId: string;
  try {
    ({ agentId } = requireAgentHeaders(request));
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Missing agent headers",
      },
      { status: 401 },
    );
  }

  const url = new URL(request.url);
  const emailParam = url.searchParams.get("email");
  const parsed = getOrdersArgsSchema.safeParse({
    email: emailParam?.trim() ? emailParam : undefined,
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      { error: issue?.message ?? "Invalid query parameters" },
      { status: 400 },
    );
  }

  const connector = await getByAgentId(agentId);
  if (!connector) {
    return NextResponse.json(
      { error: "Medicine connector is not configured for this agent" },
      { status: 404 },
    );
  }

  const rows = await listOrdersForConnector({
    connectorId: connector.id,
    email: parsed.data.email,
  });

  const orders = rows.map((order) => ({
    order_id: order.id,
    name: order.name,
    email: order.email,
    status: order.status,
    created_at: order.createdAt.toISOString(),
    total_amount: centsToAmount(order.totalAmountCents),
    items: order.items.map((item) => ({
      medicine_id: item.medicineId,
      medicine_name: item.medicineName,
      quantity: item.quantity,
      unit_amount: centsToAmount(item.unitAmountCents),
      amount: centsToAmount(item.amountCents),
    })),
  }));

  return NextResponse.json({
    ok: true,
    store_label: connector.storeLabel,
    count: orders.length,
    orders,
    ...(parsed.data.email
      ? { email: parsed.data.email.trim().toLowerCase() }
      : {}),
  });
}
