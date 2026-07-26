import { NextResponse, type NextRequest } from "next/server";
import { MCP_APP_MIME_TYPE, UI_ORDER } from "@/lib/medicine/tools";
import { ORDER_HTML } from "@/lib/medicine/ui-resources";

const RESOURCES: Record<
  string,
  { name: string; description: string; html: string }
> = {
  [UI_ORDER]: {
    name: "order",
    description:
      "Interactive medicine order form with quantities, total, name, and email",
    html: ORDER_HTML,
  },
};

/**
 * MCP Apps `resources/read` mirror for HTTP connectors.
 * Agentblit calls this server-to-server; browsers never hit it directly.
 */
export async function GET(req: NextRequest) {
  const uri = req.nextUrl.searchParams.get("uri")?.trim() ?? "";
  if (!uri) {
    return NextResponse.json(
      { error: "Missing `uri` query parameter" },
      { status: 400 },
    );
  }
  if (!uri.startsWith("ui://")) {
    return NextResponse.json(
      { error: "Only ui:// resources are supported" },
      { status: 400 },
    );
  }

  const resource = RESOURCES[uri];
  if (!resource) {
    return NextResponse.json(
      { error: `Unknown resource: ${uri}` },
      { status: 404 },
    );
  }

  return NextResponse.json({
    contents: [
      {
        uri,
        mimeType: MCP_APP_MIME_TYPE,
        text: resource.html,
        _meta: {
          ui: {
            prefersBorder: true,
            csp: {
              connectDomains: [],
              resourceDomains: [],
            },
          },
        },
      },
    ],
  });
}
