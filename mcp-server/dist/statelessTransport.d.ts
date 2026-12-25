import type { Request, Response } from "express";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
export declare function handleStatelessRequest(server: McpServer, req: Request, res: Response): Promise<void>;
