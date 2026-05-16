export async function runReadFileTool(parameters, context) {
  const { filePath } = parameters ?? {};
  return context.fileGuard.readAllowedFile(filePath);
}
