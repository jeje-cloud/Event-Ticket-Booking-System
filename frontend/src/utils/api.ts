export function getApiStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status
    return typeof status === 'number' ? status : undefined
  }
  return undefined
}

export function getApiMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}
