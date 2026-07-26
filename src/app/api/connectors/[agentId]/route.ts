import { NextResponse } from "next/server";
import { centsToAmount } from "@/lib/medicine/constants";
import {
  getConnectorWithMedicines,
  upsert,
} from "@/lib/medicine/repo";
import { medicineConnectorConfigSchema } from "@/lib/medicine/tools";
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

  const connector = await getConnectorWithMedicines(agentId);
  if (!connector) {
    return NextResponse.json({ ok: true, connector: null });
  }

  return NextResponse.json({
    ok: true,
    connector: {
      agentId: connector.agentId,
      storeLabel: connector.storeLabel,
      medicines: connector.medicines.map((medicine) => ({
        id: medicine.id,
        name: medicine.name,
        description: medicine.description,
        quantity: medicine.quantity,
        amount: centsToAmount(medicine.amountCents),
      })),
    },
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

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const bodyParse = medicineConnectorConfigSchema.safeParse(json);
  if (!bodyParse.success) {
    const issue = bodyParse.error.issues[0];
    return NextResponse.json(
      { ok: false, error: issue?.message ?? "Invalid request body" },
      { status: 400 },
    );
  }

  const body = bodyParse.data;
  const connector = await upsert({
    agentId,
    userId: auth.userId,
    storeLabel: body.storeLabel,
  });

  return NextResponse.json({
    ok: true,
    connector: {
      agentId: connector.agentId,
      storeLabel: connector.storeLabel,
    },
    finalize: Boolean(body.finalize),
  });
}
