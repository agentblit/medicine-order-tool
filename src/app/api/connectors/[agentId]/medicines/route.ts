import { NextResponse } from "next/server";
import { amountToCents, centsToAmount } from "@/lib/medicine/constants";
import { createMedicine, listMedicines } from "@/lib/medicine/repo";
import { medicineSchema } from "@/lib/medicine/tools";
import {
  requireConnectorOwner,
  requireConnectorSetupAuth,
} from "@/lib/auth/require-connector-setup-auth";

type RouteContext = {
  params: Promise<{ agentId: string }>;
};

function serializeMedicine(medicine: {
  id: string;
  name: string;
  description: string;
  quantity: number;
  amountCents: number;
}) {
  return {
    id: medicine.id,
    name: medicine.name,
    description: medicine.description,
    quantity: medicine.quantity,
    amount: centsToAmount(medicine.amountCents),
  };
}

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

  const medicines = await listMedicines(ownership.connector.id);
  return NextResponse.json({
    ok: true,
    storeLabel: ownership.connector.storeLabel,
    medicines: medicines.map(serializeMedicine),
  });
}

export async function POST(request: Request, context: RouteContext) {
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
      { ok: false, error: "Save connector settings before adding medicines" },
      { status: 400 },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const bodyParse = medicineSchema.safeParse(json);
  if (!bodyParse.success) {
    const issue = bodyParse.error.issues[0];
    return NextResponse.json(
      { ok: false, error: issue?.message ?? "Invalid request body" },
      { status: 400 },
    );
  }

  try {
    const medicine = await createMedicine({
      connectorId: ownership.connector.id,
      name: bodyParse.data.name,
      description: bodyParse.data.description,
      quantity: bodyParse.data.quantity,
      amountCents: amountToCents(bodyParse.data.amount),
    });
    return NextResponse.json({
      ok: true,
      medicine: serializeMedicine(medicine),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create medicine";
    if (message.includes("unique")) {
      return NextResponse.json(
        { ok: false, error: "A medicine with this name already exists" },
        { status: 400 },
      );
    }
    throw error;
  }
}
