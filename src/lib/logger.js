export function logInfo(scope, message, meta = {}) {
  const entry = {
    level: "INFO",
    timestamp: new Date().toISOString(),
    scope,
    message,
    ...meta,
  };
  console.log(JSON.stringify(entry));
}

export function logError(scope, error, meta = {}) {
  const entry = {
    level: "ERROR",
    timestamp: new Date().toISOString(),
    scope,
    message: error instanceof Error ? error.message : String(error),
    stack:
      process.env.NODE_ENV !== "production" && error instanceof Error
        ? error.stack
        : undefined,
    ...meta,
  };
  console.error(JSON.stringify(entry));
}
