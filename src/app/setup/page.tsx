"use client";

import {
  type FormEvent,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MedicineManager } from "@/components/medicine-manager";
import { ThemeToggle } from "@/components/theme-toggle";
import { authClient } from "@/lib/auth-client";
import { Pill } from "lucide-react";

type Step = "config" | "medicines";

type MedicineRow = {
  id: string;
  name: string;
  description?: string | null;
  quantity: number;
  amount: number;
};

type ConnectorConfig = {
  storeLabel: string;
};

type SetupClaims = {
  agentId: string;
  connectorKey: string;
};

const STEPS: { id: Step; label: string }[] = [
  { id: "config", label: "Settings" },
  { id: "medicines", label: "Medicines" },
];

const defaultConfig: ConnectorConfig = {
  storeLabel: "",
};

const inputClassName =
  "h-10 w-full rounded-lg border border-border bg-muted px-3 text-sm text-foreground outline-none transition-shadow focus:border-ring focus:bg-card focus:ring-2 focus:ring-ring/30";
const labelClassName = "mb-1.5 block text-sm font-semibold text-foreground";
const hintClassName = "mt-1 text-xs text-muted-foreground";
const buttonPrimaryClassName =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
const buttonOutlineClassName =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50";
const footerClassName = "flex items-center justify-between gap-3 pt-2";

function setupQuery(claims: SetupClaims) {
  return new URLSearchParams({
    agentId: claims.agentId,
    connectorKey: claims.connectorKey,
  }).toString();
}

function SetupShell({
  step,
  onStepChange,
  error,
  children,
  loading = false,
  email,
  onSwitchAccount,
}: {
  step: Step;
  onStepChange?: (step: Step) => void;
  error: string;
  children: ReactNode;
  loading?: boolean;
  email?: string;
  onSwitchAccount?: () => void;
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
              Medicine order setup
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {email ? (
              <span className="hidden max-w-[200px] truncate text-xs text-muted-foreground sm:block">
                {email}
              </span>
            ) : null}
            <ThemeToggle />
            {onSwitchAccount ? (
              <button
                type="button"
                onClick={onSwitchAccount}
                className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                Switch
              </button>
            ) : null}
          </div>
        </nav>
      </header>

      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <header className="mb-6">
          <h1 className="text-lg font-semibold text-foreground">
            Configure connector
          </h1>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            Add medicines with stock quantities for this agent&apos;s pharmacy
            catalog.
          </p>
        </header>

        <nav aria-label="Setup steps" className="mb-6">
          <ol className="flex flex-wrap gap-2">
            {STEPS.map((item, index) => {
              const selected = step === item.id;
              const reachable = onStepChange && !loading;

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={!reachable}
                    aria-current={selected ? "step" : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      onStepChange?.(item.id);
                    }}
                    className={`inline-flex h-9 cursor-pointer items-center rounded-lg border px-3 text-sm transition-colors disabled:cursor-default ${
                      selected
                        ? "border-primary bg-primary-soft font-medium text-primary"
                        : "border-border text-muted-foreground hover:text-foreground disabled:hover:text-muted-foreground"
                    }`}
                  >
                    <span className="tabular-nums">{index + 1}.</span>
                    <span className="ml-1">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div role="status" aria-live="polite" aria-atomic="true" className="mb-5">
          {error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          ) : null}
        </div>

        <div className="relative">
          {loading ? (
            <div className="space-y-4" aria-busy="true" aria-live="polite">
              <div className="h-4 w-40 animate-pulse rounded bg-muted" />
              <div className="h-10 w-full animate-pulse rounded-lg bg-muted" />
              <div className="h-4 w-56 animate-pulse rounded bg-muted" />
              <div className="h-10 w-full animate-pulse rounded-lg bg-muted" />
              <p className="pt-2 text-sm text-muted-foreground">Loading setup…</p>
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
}

function SetupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const agentId = searchParams.get("agentId")?.trim() ?? "";
  const connectorKey = searchParams.get("connectorKey")?.trim() ?? "";

  const claims = useMemo<SetupClaims | null>(() => {
    if (!agentId || !connectorKey) return null;
    return { agentId, connectorKey };
  }, [agentId, connectorKey]);

  const setupReturnPath = useMemo(() => {
    const params = new URLSearchParams();
    if (agentId) params.set("agentId", agentId);
    if (connectorKey) params.set("connectorKey", connectorKey);
    const query = params.toString();
    return query ? `/setup?${query}` : "/setup";
  }, [agentId, connectorKey]);

  const { data: session, isPending: sessionPending } = authClient.useSession();
  const signingOutRef = useRef(false);
  const isAuthenticated = Boolean(session?.user);

  const [step, setStep] = useState<Step>("config");
  const [config, setConfig] = useState<ConnectorConfig>(defaultConfig);
  const [medicines, setMedicines] = useState<MedicineRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadConnector = useCallback(async () => {
    if (!claims) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/connectors/${encodeURIComponent(claims.agentId)}?${setupQuery(claims)}`,
        { credentials: "include" },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        connector?: {
          storeLabel: string;
          medicines: MedicineRow[];
        } | null;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "Failed to load connector");
      }
      if (data.connector) {
        setConfig({ storeLabel: data.connector.storeLabel });
        setMedicines(data.connector.medicines);
        setStep("medicines");
      } else {
        setConfig(defaultConfig);
        setMedicines([]);
        setStep("config");
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load connector",
      );
    } finally {
      setLoading(false);
    }
  }, [claims]);

  useEffect(() => {
    if (sessionPending || signingOutRef.current) return;
    if (!isAuthenticated) {
      window.location.assign(`/login?next=${encodeURIComponent(setupReturnPath)}`);
      return;
    }
    if (!claims) {
      setLoading(false);
      setError("Missing agentId or connectorKey");
      return;
    }
    queueMicrotask(() => {
      void loadConnector();
    });
  }, [
    sessionPending,
    isAuthenticated,
    claims,
    loadConnector,
    router,
    setupReturnPath,
  ]);

  async function saveConfig(event: FormEvent) {
    event.preventDefault();
    if (!claims) return;
    if (!config.storeLabel.trim()) {
      setError("Enter a store label");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const res = await fetch(
        `/api/connectors/${encodeURIComponent(claims.agentId)}?${setupQuery(claims)}`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storeLabel: config.storeLabel.trim() }),
        },
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "Failed to save settings");
      }
      setStep("medicines");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Failed to save settings",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAddMedicine(input: {
    name: string;
    description: string;
    quantity: number;
    amount: number;
  }) {
    if (!claims) return;
    setPendingAction("add-medicine");
    setError("");
    try {
      const res = await fetch(
        `/api/connectors/${encodeURIComponent(claims.agentId)}/medicines?${setupQuery(claims)}`,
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
    if (!claims) return;
    setPendingAction(`edit-medicine:${input.medicineId}`);
    setError("");
    try {
      const res = await fetch(
        `/api/connectors/${encodeURIComponent(claims.agentId)}/medicines/${encodeURIComponent(input.medicineId)}?${setupQuery(claims)}`,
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
    if (!claims) return;
    setPendingAction(`delete-medicine:${medicineId}`);
    setError("");
    try {
      const res = await fetch(
        `/api/connectors/${encodeURIComponent(claims.agentId)}/medicines/${encodeURIComponent(medicineId)}?${setupQuery(claims)}`,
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

  async function finishSetup() {
    if (!claims) return;
    if (medicines.length === 0) {
      setError("Add at least one medicine before finishing");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const res = await fetch(
        `/api/connectors/${encodeURIComponent(claims.agentId)}?${setupQuery(claims)}`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            storeLabel: config.storeLabel.trim() || "Pharmacy",
            finalize: true,
          }),
        },
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "Failed to finalize setup");
      }
      window.location.href = `/api/setup/finish?${setupQuery(claims)}`;
    } catch (finishError) {
      setError(
        finishError instanceof Error
          ? finishError.message
          : "Failed to finish setup",
      );
      setSaving(false);
    }
  }

  async function switchAccount() {
    signingOutRef.current = true;
    // Ends the Agentblit session too, so the user can pick another account.
    const { data } = await authClient.signOut({ disableRedirect: true });
    window.location.assign(
      data?.url ?? `/login?next=${encodeURIComponent(setupReturnPath)}`,
    );
  }

  if (sessionPending || (isAuthenticated && loading && !error)) {
    return (
      <SetupShell step={step} error="" loading email={session?.user?.email}>
        {null}
      </SetupShell>
    );
  }

  if (!isAuthenticated) {
    return (
      <SetupShell step={step} error="" loading>
        {null}
      </SetupShell>
    );
  }

  return (
    <SetupShell
      step={step}
      onStepChange={claims ? setStep : undefined}
      error={error}
      email={session?.user?.email}
      onSwitchAccount={() => void switchAccount()}
    >
      {step === "config" ? (
        <form className="space-y-5" onSubmit={(e) => void saveConfig(e)}>
          <div>
            <label htmlFor="store-label" className={labelClassName}>
              Store label
            </label>
            <input
              id="store-label"
              className={inputClassName}
              value={config.storeLabel}
              onChange={(event) =>
                setConfig((current) => ({
                  ...current,
                  storeLabel: event.target.value,
                }))
              }
              placeholder="e.g. City Pharmacy"
              disabled={saving}
              required
            />
            <p className={hintClassName}>
              Shown when agents search and order from this catalog.
            </p>
          </div>
          <div className={footerClassName}>
            <span />
            <button
              type="submit"
              className={buttonPrimaryClassName}
              disabled={saving || !config.storeLabel.trim()}
            >
              {saving ? "Saving…" : "Continue"}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-6">
          <MedicineManager
            medicines={medicines}
            pendingAction={pendingAction}
            disabled={saving}
            onAdd={handleAddMedicine}
            onUpdate={handleUpdateMedicine}
            onDelete={handleDeleteMedicine}
            onValidationError={setError}
          />
          <div className={footerClassName}>
            <button
              type="button"
              className={buttonOutlineClassName}
              disabled={saving}
              onClick={() => setStep("config")}
            >
              Back
            </button>
            <button
              type="button"
              className={buttonPrimaryClassName}
              disabled={saving || medicines.length === 0}
              onClick={() => void finishSetup()}
            >
              {saving ? "Finishing…" : "Finish setup"}
            </button>
          </div>
        </div>
      )}
    </SetupShell>
  );
}

export default function SetupPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading…
        </div>
      }
    >
      <SetupContent />
    </Suspense>
  );
}
