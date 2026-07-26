import { NextResponse } from "next/server";
import { centsToAmount } from "@/lib/medicine/constants";
import { listOrdersForConnector } from "@/lib/medicine/repo";
import {
  requireConnectorOwner,
  requireConnectorSetupAuth,
} from "@/lib/auth/require-connector-setup-auth";

type RouteContext = {
  params: Promise<{ agentId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { agentId } = await context.params;
  const auth = await requireConnectorSetupAuth(request, agentId);
  if (!auth.ok) {
    return auth.response;
  }

  const ownership = await requireConnectorOwner(agentId, auth.userId);
  if (!ownership.ok) {
    return ownership.response;
  }
  if (!ownership.connector) {
    return NextResponse.json(
      { ok: false, error: "Medicine connector is not configured" },
      { status: 400 },
    );
  }

  const rows = await listOrdersForConnector({
    connectorId: ownership.connector.id,
  });

  return NextResponse.json({
    ok: true,
    orders: rows.map((order) => ({
      id: order.id,
      name: order.name,
      email: order.email,
      status: order.status,
      createdAt: order.createdAt.toISOString(),
      totalAmount: centsToAmount(order.totalAmountCents),
      items: order.items.map((item) => ({
        medicineId: item.medicineId,
        medicineName: item.medicineName,
        quantity: item.quantity,
        unitAmount: centsToAmount(item.unitAmountCents),
        amount: centsToAmount(item.amountCents),
      })),
    })),
  });
}
