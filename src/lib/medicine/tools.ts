import { z } from "zod";

/** Matches agentblit `ToolPermissionMode` wire values. */
export enum ToolPermissionMode {
  AlwaysAllow = "always_allow",
  NeedsApproval = "needs_approval",
  Blocked = "blocked",
}

export type Tool = {
  name: string;
  description: string;
  parameters: object;
  permissionMode: ToolPermissionMode;
};

const ask = ToolPermissionMode.NeedsApproval;
const allow = ToolPermissionMode.AlwaysAllow;

export const MEDICINE_CONNECTOR_KEY = "medicine_order";

export const searchMedicineArgsSchema = z.object({
  query: z.string().trim().min(1, "query is required").max(255),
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
});

export const MEDICINE_TOOLS: Tool[] = [
  {
    name: "search_medicine",
    description:
      "Search the pharmacy catalog by medicine name. Returns matching medicines with id, name, description, and available quantity. Call this before order_medicines to find medicine IDs.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search text matched against medicine names",
        },
      },
      required: ["query"],
    },
    permissionMode: allow,
  },
  {
    name: "order_medicines",
    description:
      "Place an order for one or more medicines by id and quantity. Deducts stock. Prefer medicine IDs from search_medicine. Requires the orderer's name and email.",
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
    permissionMode: ask,
  },
];

/** OpenAI tools/list shape including `permission_mode`. */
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
    })),
  };
}
