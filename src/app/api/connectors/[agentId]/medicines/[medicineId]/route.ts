import { NextResponse } from "next/server";
import {
  deleteMedicine,
  getMedicineForAgent,
  updateMedicine,
} from "@/lib/medicine/repo";
import { medicineSchema } from "@/lib/medicine/tools";
import {
  requireConnectorOwner,
  requireConnectorSetupAuth,
} from "@/lib/auth/require-connector-setup-auth";

type RouteContext = {
  params: Promise<{ agentId: string; medicineId: string }>;
};

export async function PUT(request: Request, context: RouteContext) {
  const { agentId, medicineId } = await context.params;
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

  const bodyParse = medicineSchema.safeParse(json);
  if (!bodyParse.success) {
    const issue = bodyParse.error.issues[0];
    return NextResponse.json(
      { ok: false, error: issue?.message ?? "Invalid request body" },
      { status: 400 },
    );
  }

  const owned = await getMedicineForAgent({ agentId, medicineId });
  if (!owned) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  try {
    const updated = await updateMedicine({
      medicineId,
      name: bodyParse.data.name,
      description: bodyParse.data.description,
      quantity: bodyParse.data.quantity,
    });
    return NextResponse.json({ ok: true, medicine: updated });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update medicine";
    if (message.includes("unique")) {
      return NextResponse.json(
        { ok: false, error: "A medicine with this name already exists" },
        { status: 400 },
      );
    }
    throw error;
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const { agentId, medicineId } = await context.params;
  const auth = await requireConnectorSetupAuth(request, agentId);
  if (!auth.ok) {
    return auth.response;
  }

  const ownership = await requireConnectorOwner(agentId, auth.userId);
  if (!ownership.ok) {
    return ownership.response;
  }

  const owned = await getMedicineForAgent({ agentId, medicineId });
  if (!owned) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  try {
    await deleteMedicine(medicineId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete medicine";
    if (message.includes("restrict") || message.includes("foreign key")) {
      return NextResponse.json(
        {
          ok: false,
          error: "Cannot delete a medicine that has existing orders",
        },
        { status: 400 },
      );
    }
    throw error;
  }
}
