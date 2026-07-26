"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { formatAmount } from "@/lib/medicine/constants";

export type MedicineManagerItem = {
  id: string;
  name: string;
  description?: string | null;
  quantity: number;
  amount: number;
};

type MedicineManagerProps = {
  medicines: MedicineManagerItem[];
  pendingAction: string | null;
  loading?: boolean;
  disabled?: boolean;
  emptyMessage?: string;
  onAdd: (input: {
    name: string;
    description: string;
    quantity: number;
    amount: number;
  }) => void | Promise<void>;
  onUpdate: (input: {
    medicineId: string;
    name: string;
    description: string;
    quantity: number;
    amount: number;
  }) => void | Promise<void>;
  onDelete: (medicineId: string) => void | Promise<void>;
  onValidationError?: (message: string) => void;
};

export function MedicineManager({
  medicines,
  pendingAction,
  loading = false,
  disabled = false,
  emptyMessage,
  onAdd,
  onUpdate,
  onDelete,
  onValidationError,
}: MedicineManagerProps) {
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newQuantity, setNewQuantity] = useState("0");
  const [newAmount, setNewAmount] = useState("0");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editQuantity, setEditQuantity] = useState("0");
  const [editAmount, setEditAmount] = useState("0");

  const isBusy = disabled || pendingAction !== null;

  const inputCls =
    "h-10 w-full rounded-lg border border-border bg-muted px-3 text-sm text-foreground outline-none transition-shadow placeholder:text-placeholder-foreground focus:border-ring focus:bg-card focus:ring-2 focus:ring-ring/30";
  const textareaCls =
    "min-h-20 w-full rounded-lg border border-border bg-muted px-3 py-2 text-sm text-foreground outline-none transition-shadow placeholder:text-placeholder-foreground focus:border-ring focus:bg-card focus:ring-2 focus:ring-ring/30";
  const btnOutlineCls =
    "inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50";
  const btnPrimaryCls =
    "inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

  function parseQuantity(raw: string): number | null {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    return Number(trimmed);
  }

  function parseAmount(raw: string): number | null {
    const trimmed = raw.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
    return Number(trimmed);
  }

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (!newName.trim()) {
      onValidationError?.("Enter a medicine name");
      return;
    }
    const quantity = parseQuantity(newQuantity);
    if (quantity === null) {
      onValidationError?.("Quantity must be a non-negative integer");
      return;
    }
    const amount = parseAmount(newAmount);
    if (amount === null) {
      onValidationError?.("Amount must be a non-negative number (e.g. 12.50)");
      return;
    }
    try {
      await onAdd({
        name: newName.trim(),
        description: newDescription.trim(),
        quantity,
        amount,
      });
      setNewName("");
      setNewDescription("");
      setNewQuantity("0");
      setNewAmount("0");
    } catch {
      // Parent reports the error.
    }
  }

  function startEdit(medicine: MedicineManagerItem) {
    setEditingId(medicine.id);
    setEditName(medicine.name);
    setEditDescription(medicine.description ?? "");
    setEditQuantity(String(medicine.quantity));
    setEditAmount(formatAmount(Math.round(medicine.amount * 100)));
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditDescription("");
    setEditQuantity("0");
    setEditAmount("0");
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!editingId) return;
    if (!editName.trim()) {
      onValidationError?.("Enter a medicine name");
      return;
    }
    const quantity = parseQuantity(editQuantity);
    if (quantity === null) {
      onValidationError?.("Quantity must be a non-negative integer");
      return;
    }
    const amount = parseAmount(editAmount);
    if (amount === null) {
      onValidationError?.("Amount must be a non-negative number (e.g. 12.50)");
      return;
    }
    try {
      await onUpdate({
        medicineId: editingId,
        name: editName.trim(),
        description: editDescription.trim(),
        quantity,
        amount,
      });
      cancelEdit();
    } catch {
      // Parent reports the error.
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-foreground">
          Add medicine
        </p>
        <form className="flex flex-col gap-2" onSubmit={(e) => void handleAdd(e)}>
          <input
            id="medicine-name"
            className={inputCls}
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Medicine name"
            disabled={isBusy}
          />
          <textarea
            id="medicine-description"
            className={textareaCls}
            value={newDescription}
            onChange={(event) => setNewDescription(event.target.value)}
            placeholder="Description (optional)"
            disabled={isBusy}
            rows={3}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              id="medicine-quantity"
              className={inputCls}
              type="number"
              min={0}
              step={1}
              value={newQuantity}
              onChange={(event) => setNewQuantity(event.target.value)}
              placeholder="Quantity"
              disabled={isBusy}
              aria-label="Quantity"
            />
            <input
              id="medicine-amount"
              className={inputCls}
              type="number"
              min={0}
              step="0.01"
              value={newAmount}
              onChange={(event) => setNewAmount(event.target.value)}
              placeholder="Amount"
              disabled={isBusy}
              aria-label="Amount"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className={btnPrimaryCls}
              disabled={isBusy || !newName.trim()}
            >
              {pendingAction === "add-medicine" ? "Adding…" : "Add"}
            </button>
          </div>
        </form>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Medicines</h2>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : medicines.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              {emptyMessage ?? "No medicines yet. Add one above."}
            </p>
          </div>
        ) : (
          <ul className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            {medicines.map((medicine, index) => {
              const editing = editingId === medicine.id;

              if (editing) {
                return (
                  <li
                    key={medicine.id}
                    className={`px-4 py-3 ${index !== 0 ? "border-t border-border" : ""}`}
                  >
                    <form
                      className="space-y-2"
                      onSubmit={(event) => void handleSave(event)}
                    >
                      <input
                        className={inputCls}
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        placeholder="Name"
                        disabled={isBusy}
                        aria-label="Medicine name"
                        autoFocus
                      />
                      <textarea
                        className={textareaCls}
                        value={editDescription}
                        onChange={(event) =>
                          setEditDescription(event.target.value)
                        }
                        placeholder="Description (optional)"
                        disabled={isBusy}
                        aria-label="Medicine description"
                        rows={3}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          className={inputCls}
                          type="number"
                          min={0}
                          step={1}
                          value={editQuantity}
                          onChange={(event) =>
                            setEditQuantity(event.target.value)
                          }
                          placeholder="Quantity"
                          disabled={isBusy}
                          aria-label="Quantity"
                        />
                        <input
                          className={inputCls}
                          type="number"
                          min={0}
                          step="0.01"
                          value={editAmount}
                          onChange={(event) =>
                            setEditAmount(event.target.value)
                          }
                          placeholder="Amount"
                          disabled={isBusy}
                          aria-label="Amount"
                        />
                      </div>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="submit"
                          className={btnPrimaryCls}
                          disabled={isBusy || !editName.trim()}
                        >
                          {pendingAction === `edit-medicine:${medicine.id}`
                            ? "Saving…"
                            : "Save"}
                        </button>
                        <button
                          type="button"
                          className={btnOutlineCls}
                          disabled={isBusy}
                          onClick={cancelEdit}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </li>
                );
              }

              return (
                <li
                  key={medicine.id}
                  className={`flex items-center gap-2 ${
                    index !== 0 ? "border-t border-border" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1 px-4 py-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm font-medium text-foreground">
                        {medicine.name}
                      </p>
                      <p className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                        {formatAmount(Math.round(medicine.amount * 100))} · Qty{" "}
                        {medicine.quantity}
                      </p>
                    </div>
                    {medicine.description ? (
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {medicine.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1 pr-3">
                    <button
                      type="button"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => startEdit(medicine)}
                      disabled={isBusy}
                      aria-label={`Edit ${medicine.name}`}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => void onDelete(medicine.id)}
                      disabled={isBusy}
                      aria-label={`Delete ${medicine.name}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
