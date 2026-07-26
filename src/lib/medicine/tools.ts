import { z } from "zod";

/** Matches agentblit `ToolPermissionMode` wire values. */
export enum ToolPermissionMode {
  AlwaysAllow = "always_allow",
  NeedsApproval = "needs_approval",
  Blocked = "blocked",
}

export type ToolUiMeta = {
  resourceUri: string;
  visibility?: Array<"model" | "app">;
};

export type Tool = {
  name: string;
  description: string;
  parameters: object;
  permissionMode: ToolPermissionMode;
  ui?: ToolUiMeta;
};

const allow = ToolPermissionMode.AlwaysAllow;

export const MEDICINE_CONNECTOR_KEY = "medicine_order";

export const UI_ORDER = "ui://medicine/order";
export const MCP_APP_MIME_TYPE = "text/html;profile=mcp-app";

const searchItemSchema = z.object({
  query: z.string().trim().min(1, "query is required").max(255),
  quantity: z
    .number()
    .int("quantity must be an integer")
    .min(1, "quantity must be at least 1")
    .optional(),
});

export const searchMedicineArgsSchema = z
  .object({
    /** Single-medicine search (legacy / simple). */
    query: z.string().trim().min(1).max(255).optional(),
    quantity: z
      .number()
      .int("quantity must be an integer")
      .min(1, "quantity must be at least 1")
      .optional(),
    /**
     * Multi-medicine search. Prefer this when the user asks for more than one
     * medicine (each with its own quantity).
     */
    items: z.array(searchItemSchema).min(1).max(20).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.items?.length && !data.query?.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Provide query or items",
      });
    }
  });

export const orderMedicinesArgsSchema = z.object({
  items: z
    .array(
      z.object({
        medicine_id: z.string().uuid("medicine_id must be a valid UUID"),
        quantity: z
          .number()
          .int("quantity must be an integer")
          .min(1, "quantity must be at least 1"),
      }),
    )
    .min(1, "At least one item is required"),
  name: z.string().trim().min(1, "name is required").max(255),
  email: z.string().trim().email("email must be a valid email"),
});

export const getOrdersArgsSchema = z.object({
  email: z.string().trim().email("email must be a valid email").optional(),
});

export const medicineConnectorConfigSchema = z.object({
  storeLabel: z.string().trim().min(1, "Store label is required").max(100),
  finalize: z.boolean().optional(),
});

export const medicineSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(255),
  description: z.string().trim().max(2000).optional().default(""),
  quantity: z
    .number()
    .int("Quantity must be an integer")
    .min(0, "Quantity cannot be negative")
    .max(1_000_000, "Quantity is too large"),
  amount: z
    .number()
    .min(0, "Amount cannot be negative")
    .max(1_000_000, "Amount is too large"),
});

export const MEDICINE_TOOLS: Tool[] = [
  {
    name: "search_medicine",
    description:
      "Search the pharmacy catalog and open an interactive order UI. For ONE medicine use query + optional quantity. For MULTIPLE medicines (e.g. 'Paracetamol 2 and Metoprolol 5'), ALWAYS pass items: [{query, quantity}, ...] in a single call so all medicines appear together with quantities pre-filled. Do not call this tool once per medicine.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Search text for a single medicine. Prefer items when ordering more than one.",
        },
        quantity: {
          type: "integer",
          description:
            "Optional quantity for a single-medicine search (used with query).",
          minimum: 1,
        },
        items: {
          type: "array",
          description:
            "Multiple medicines to find and prefill. Use one entry per medicine the user named.",
          items: {
            type: "object",
            properties: {
              query: {
                type: "string",
                description: "Medicine name to search",
              },
              quantity: {
                type: "integer",
                description: "Requested quantity for this medicine",
                minimum: 1,
              },
            },
            required: ["query"],
          },
        },
      },
    },
    permissionMode: allow,
    ui: { resourceUri: UI_ORDER },
  },
  {
    name: "order_medicines",
    description:
      "Place an order for one or more medicines by id and quantity. Deducts stock. Prefer medicine IDs from search_medicine, or let the user place the order via the search_medicine UI. Requires the orderer's name and email.",
    parameters: {
      type: "object",
      properties: {
        items: {
          type: "array",
          description: "Medicines to order",
          items: {
            type: "object",
            properties: {
              medicine_id: {
                type: "string",
                description: "UUID of the medicine (from search_medicine)",
              },
              quantity: {
                type: "integer",
                description: "Quantity to order (must be <= available stock)",
                minimum: 1,
              },
            },
            required: ["medicine_id", "quantity"],
          },
        },
        name: {
          type: "string",
          description: "Name of the person placing the order",
        },
        email: {
          type: "string",
          description: "Email of the person placing the order",
        },
      },
      required: ["items", "name", "email"],
    },
    permissionMode: allow,
  },
];

/** OpenAI tools/list shape including `permission_mode` and MCP Apps `_meta.ui`. */
export function toOpenAiToolsList() {
  return {
    tools: MEDICINE_TOOLS.map((tool) => ({
      type: "function" as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      },
      permission_mode: tool.permissionMode,
      ...(tool.ui
        ? {
            _meta: {
              ui: {
                resourceUri: tool.ui.resourceUri,
                ...(tool.ui.visibility
                  ? { visibility: tool.ui.visibility }
                  : {}),
              },
            },
          }
        : {}),
    })),
  };
}
