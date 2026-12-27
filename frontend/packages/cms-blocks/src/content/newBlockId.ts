export function newBlockId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi != null && 'randomUUID' in cryptoApi) {
    return cryptoApi.randomUUID();
  }
  return `b-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

