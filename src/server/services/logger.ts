export type LogSeverity = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR';

export interface StructuredLogEntry {
  severity: LogSeverity;
  message: string;
  component: string;
  timestamp: string;
  [key: string]: unknown;
}

export function logEvent(
  severity: LogSeverity,
  component: string,
  message: string,
  meta?: Record<string, unknown>,
): void {
  if (process.env.NODE_ENV === 'test' && severity === 'INFO') {
    return;
  }

  const entry: StructuredLogEntry = {
    severity,
    message,
    component,
    timestamp: new Date().toISOString(),
    ...(meta ?? {}),
  };

  const serialized = JSON.stringify(entry);
  if (severity === 'ERROR') {
    console.error(serialized);
  } else if (severity === 'WARNING') {
    console.warn(serialized);
  } else {
    console.log(serialized);
  }
}
