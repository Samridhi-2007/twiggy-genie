import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { AjvJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/ajv";

// The caller owns the transport lifecycle and supplies an appropriately configured
// transport when the server requires a session. No credentials are stored here.
export function createMcpClient({ url, transport, token, timeoutMs = 10000 } = {}) {
  if (!transport && (!url || !token)) throw new Error("An MCP URL and bearer token are required.");
  const client = new Client({ name: "twiggy-gemini-agent", version: "1.0.0" });
  const wire = transport ?? new StreamableHTTPClientTransport(new URL(url), {
    requestInit: {
      headers: { Authorization: `Bearer ${token}` },
    },
  });
  const validator = new AjvJsonSchemaValidator();
  let tools;
  let connecting;
  const requestOptions = () => ({ timeout: timeoutMs });

  async function connect() {
    if (!connecting) {
      connecting = (async () => {
        await client.connect(wire, requestOptions());
        const discovered = [];
        let cursor;
        do {
          const page = await client.listTools(cursor ? { cursor } : undefined, requestOptions());
          discovered.push(...page.tools);
          cursor = page.nextCursor;
        } while (cursor);
        tools = new Map(discovered.map(tool => [tool.name, {
          ...tool,
          validate: validator.getValidator(tool.inputSchema),
        }]));
      })().catch(async error => {
        await client.close().catch(() => {});
        throw error;
      });
    }
    await connecting;
  }

  return {
    async listTools() {
      await connect();
      return [...tools.values()].map(({ validate, ...tool }) => tool);
    },
    async callTool(name, args = {}) {
      await connect();
      const tool = tools.get(name);
      if (!tool) throw new Error("MCP tool is unavailable.");
      const validation = tool.validate(args);
      if (!validation.valid) throw new Error("Invalid tool arguments.");
      const result = await client.callTool({ name, arguments: args }, undefined, requestOptions());
      if (result.isError) {
        const message = result.content?.find(part => part?.type === "text")?.text;
        const error = new Error(typeof message === "string" ? message.slice(0, 500) : "MCP tool failed.");
        error.code = "MCP_TOOL_RESULT";
        throw error;
      }
      return result;
    },
    async close() {
      await client.close();
    },
  };
}


