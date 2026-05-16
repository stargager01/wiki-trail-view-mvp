export async function runWriteFileTool(parameters, context) {
  const { filePath, content, mode } = parameters ?? {};
  return context.fileGuard.writeAllowedFile(filePath, content, mode);
}
