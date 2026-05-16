import { createFileGuard } from "./file_guard.mjs";
import { TOOL_NAMES } from "./constants.mjs";
import { runReadFileTool } from "./tools/read_file.mjs";
import { runWriteFileTool } from "./tools/write_file.mjs";
import { runQueryDatabaseTool } from "./tools/query_database.mjs";
import { runProposeMergeTool } from "./tools/propose_merge.mjs";

const TOOL_RUNNERS = {
  read_file: runReadFileTool,
  write_file: runWriteFileTool,
  query_database: runQueryDatabaseTool,
  propose_merge: runProposeMergeTool,
};

export function createAgentToolRuntime({ projectRoot }) {
  const fileGuard = createFileGuard({ projectRoot });
  const context = { projectRoot, fileGuard };

  async function execute(action) {
    if (!action || typeof action !== "object") {
      throw new Error("Action must be an object.");
    }
    const { toolName, parameters = {} } = action;
    if (!TOOL_NAMES.includes(toolName)) {
      throw new Error(`Unknown tool: ${toolName}`);
    }
    const runner = TOOL_RUNNERS[toolName];
    return runner(parameters, context);
  }

  return {
    execute,
  };
}
