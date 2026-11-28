"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MedicineManager } from "@/components/medicine-manager";
import { ThemeToggle } from "@/components/theme-toggle";
import { formatAmount } from "@/lib/medicine/constants";
import { MEDICINE_CONNECTOR_KEY } from "@/lib/medicine/tools";
import { authClient } from "@/lib/auth-client";
import { ChevronRight, Link2, Pill } from "lucide-react";

type ConnectorSummary = {
  agentId: string;
  storeLabel: string;
};

type MedicineRow = {
  id: string;
  name: string;
  description?: string | null;
  quantity: number;
  amount: number;
};

type OrderItemRow = {
  medicineId: string;
  medicineName: string;
  quantity: number;
  unitAmount: number;
  amount: number;
};

type OrderRow = {
  id: string;
  name: string;
  email: string;
  status: string;
  createdAt: string;
  totalAmount: number;
  items: OrderItemRow[];
};

function connectorQuery(agentId: string) {
  return new URLSearchParams({
    agentId,
    connectorKey: MEDICINE_CONNECTOR_KEY,
  }).toString();
}

function formatOrderTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function DashboardShell({
  email,
  onSignOut,
  children,
}: {
  email: string;
  onSignOut: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-card/90 backdrop-blur-sm">
        <nav className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Pill className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-sm font-semibold text-foreground">
              Medicine Order
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden max-w-[200px] truncate text-xs text-muted-foreground sm:block">
              {email}
            </span>
            <ThemeToggle />
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              Sign out
            </button>
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        {children}
      </main>
    </div>
  );
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const agentIdParam = searchParams.get("connector")?.trim() ?? "";

  const { data: session, isPending: sessionPending } = authClient.useSession();
  const signingOutRef = useRef(false);
  const isAuthenticated = Boolean(session?.user);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connectors, setConnectors] = useState<ConnectorSummary[]>([]);
  const [medicines, setMedicines] = useState<MedicineRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [storeLabel, setStoreLabel] = useState("Pharmacy");
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const selectedConnector = useMemo(
    () => connectors.find((c) => c.agentId === agentIdParam) ?? null,
    [connectors, agentIdParam],
  );

  const setSelection = useCallback(
    (next: { connector?: string | null }) => {
      const params = new URLSearchParams();
      const connector =
        next.connector === undefined ? agentIdParam : next.connector;
      if (connector) params.set("connector", connector);
      const query = params.toString();
      router.replace(query ? `/?${query}` : "/");
    },
    [agentIdParam, router],
  );

  const loadConnectors = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/connectors", { credentials: "include" });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        connectors?: ConnectorSummary[];
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "Failed to load connectors");
      }
      setConnectors(data.connectors ?? []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load connectors",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadConnectorDetail = useCallback(async (agentId: string) => {
    setPendingAction("medicines");
    setError("");
    try {
      const [connectorRes, ordersRes] = await Promise.all([
        fetch(
          `/api/connectors/${encodeURIComponent(agentId)}?${connectorQuery(agentId)}`,
          { credentials: "include" },
        ),
        fetch(
          `/api/connectors/${encodeURIComponent(agentId)}/orders?${connectorQuery(agentId)}`,
          { credentials: "include" },
        ),
      ]);

      const data = (await connectorRes.json()) as {
        ok?: boolean;
        error?: string;
        connector?: {
          storeLabel: string;
          medicines: MedicineRow[];
        } | null;
      };
      if (!connectorRes.ok || !data.ok) {
        throw new Error(data.error ?? "Failed to load connector");
      }

      const ordersData = (await ordersRes.json()) as {
        ok?: boolean;
        error?: string;
        orders?: OrderRow[];
      };
      if (!ordersRes.ok || !ordersData.ok) {
        throw new Error(ordersData.error ?? "Failed to load orders");
      }

      if (!data.connector) {
        setMedicines([]);
        setOrders([]);
        setStoreLabel("Pharmacy");
        return;
      }
      setStoreLabel(data.connector.storeLabel);
      setMedicines(data.connector.medicines);
      setOrders(ordersData.orders ?? []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load connector",
      );
      setMedicines([]);
      setOrders([]);
    } finally {
      setPendingAction(null);
    }
  }, []);

  useEffect(() => {
    if (sessionPending || signingOutRef.current) return;
    if (!isAuthenticated) {
      window.location.assign("/login?next=" + encodeURIComponent("/"));
      return;
    }
    queueMicrotask(() => {
      void loadConnectors();
    });
  }, [sessionPending, isAuthenticated, loadConnectors, router]);

  useEffect(() => {
    if (!isAuthenticated || !agentIdParam) {
      queueMicrotask(() => {
        setMedicines([]);
        setOrders([]);
      });
      return;
    }
    queueMicrotask(() => {
      void loadConnectorDetail(agentIdParam);
    });
  }, [isAuthenticated, agentIdParam, loadConnectorDetail]);

  async function signOut() {
    signingOutRef.current = true;
    // Ends the Agentblit session too (RP-initiated logout), then returns to /login.
    const { data } = await authClient.signOut({ disableRedirect: true });
    window.location.assign(data?.url ?? "/login");
  }

  async function handleAddMedicine(input: {
    name: string;
    description: string;
    quantity: number;
    amount: number;
  }) {
    if (!agentIdParam) return;
    setPendingAction("add-medicine");
    setError("");
    try {
      const res = await fetch(
        `/api/connectors/${encodeURIComponent(agentIdParam)}/medicines?${connectorQuery(agentIdParam)}`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: input.name,
            description: input.description || undefined,
            quantity: input.quantity,
            amount: input.amount,
          }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        medicine?: MedicineRow;
      };
      if (!res.ok || !data.ok || !data.medicine) {
        throw new Error(data.error ?? "Failed to add medicine");
      }
      setMedicines((current) =>
        [...current, data.medicine!].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );
    } catch (addError) {
      setError(
        addError instanceof Error ? addError.message : "Failed to add medicine",
      );
      throw addError;
    } finally {
      setPendingAction(null);
    }
  }

  async function handleUpdateMedicine(input: {
    medicineId: string;
    name: string;
    description: string;
    quantity: number;
    amount: number;
  }) {
    if (!agentIdParam) return;
    setPendingAction(`edit-medicine:${input.medicineId}`);
    setError("");
    try {
      const res = await fetch(
        `/api/connectors/${encodeURIComponent(agentIdParam)}/medicines/${encodeURIComponent(input.medicineId)}?${connectorQuery(agentIdParam)}`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: input.name,
            description: input.description || undefined,
            quantity: input.quantity,
            amount: input.amount,
          }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        medicine?: MedicineRow;
      };
      if (!res.ok || !data.ok || !data.medicine) {
        throw new Error(data.error ?? "Failed to update medicine");
      }
      setMedicines((current) =>
        current
          .map((medicine) =>
            medicine.id === input.medicineId ? data.medicine! : medicine,
          )
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Failed to update medicine",
      );
      throw updateError;
    } finally {
      setPendingAction(null);
    }
  }

  async function handleDeleteMedicine(medicineId: string) {
    if (!agentIdParam) return;
    setPendingAction(`delete-medicine:${medicineId}`);
    setError("");
    try {
      const res = await fetch(
        `/api/connectors/${encodeURIComponent(agentIdParam)}/medicines/${encodeURIComponent(medicineId)}?${connectorQuery(agentIdParam)}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "Failed to delete medicine");
      }
      setMedicines((current) =>
        current.filter((medicine) => medicine.id !== medicineId),
      );
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Failed to delete medicine",
      );
    } finally {
      setPendingAction(null);
    }
  }

  if (sessionPending || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <DashboardShell
      email={session?.user?.email ?? ""}
      onSignOut={() => void signOut()}
    >
      {error ? (
        <div className="mb-5 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {!agentIdParam ? (
        <div className="space-y-4">
          <header>
            <h1 className="text-lg font-semibold text-foreground">
              Your pharmacies
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Select a connector to manage medicines and stock.
            </p>
          </header>

          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : connectors.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
              <Link2
                className="mx-auto h-8 w-8 text-muted-foreground"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm text-muted-foreground">
                No connectors yet. Connect this tool from an Agentblit agent to
                get started.
              </p>
            </div>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
              {connectors.map((connector, index) => (
                <li
                  key={connector.agentId}
                  className={index !== 0 ? "border-t border-border" : ""}
                >
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/60"
                    onClick={() =>
                      setSelection({ connector: connector.agentId })
                    }
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">
                        {connector.storeLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Agent {connector.agentId}
                      </p>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          <div>
            <button
              type="button"
              className="mb-3 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setSelection({ connector: null })}
            >
              ← All pharmacies
            </button>
            <h1 className="text-lg font-semibold text-foreground">
              {selectedConnector?.storeLabel ?? storeLabel}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage stock and review placed orders.
            </p>
          </div>

          <MedicineManager
            medicines={medicines}
            pendingAction={pendingAction}
            loading={pendingAction === "medicines"}
            onAdd={handleAddMedicine}
            onUpdate={handleUpdateMedicine}
            onDelete={handleDeleteMedicine}
            onValidationError={setError}
          />

          <section>
            <h2 className="mb-3 text-sm font-semibold text-foreground">
              Orders
            </h2>
            {pendingAction === "medicines" ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : orders.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center">
                <p className="text-sm text-muted-foreground">No orders yet.</p>
              </div>
            ) : (
              <ul className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                {orders.map((order, index) => (
                  <li
                    key={order.id}
                    className={`px-4 py-3.5 ${
                      index !== 0 ? "border-t border-border" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {order.name}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {order.email}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-medium capitalize text-foreground">
                          {order.status}
                        </p>
                        <p className="mt-0.5 text-xs font-medium tabular-nums text-foreground">
                          {formatAmount(Math.round(order.totalAmount * 100))}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatOrderTime(order.createdAt)}
                        </p>
                      </div>
                    </div>
                    <ul className="mt-2 space-y-1">
                      {order.items.map((item) => (
                        <li
                          key={`${order.id}-${item.medicineId}`}
                          className="flex items-center justify-between gap-3 text-xs text-muted-foreground"
                        >
                          <span className="min-w-0 truncate text-foreground">
                            {item.medicineName}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            ×{item.quantity} ·{" "}
                            {formatAmount(Math.round(item.amount * 100))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </DashboardShell>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading…
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
