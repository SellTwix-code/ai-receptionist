// Daily counters. They keep costs down and slow password guessing.

// Adds one and returns true, or returns false if the limit has been reached.
// If two messages arrive together, one of them retries, so neither goes uncounted.
export async function countOne(store, key, limit) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const entry = await store.getWithMetadata(key, { type: "json" });
    const count = entry?.data?.count ?? 0;
    if (count >= limit) return false;
    const { modified } = await store.setJSON(key, { count: count + 1 }, entry ? { onlyIfMatch: entry.etag } : { onlyIfNew: true });
    if (modified) return true;
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * (attempt + 1)));
  }
  return false; // Too busy to count safely, so don't spend money.
}

export async function atLimit(store, key, limit) {
  return ((await store.get(key, { type: "json" }))?.count ?? 0) >= limit;
}

export async function deleteOldCounters(store, today) {
  const { blobs } = await store.list({ prefix: "limits/" });
  await Promise.all(blobs.filter((b) => !b.key.startsWith(`limits/${today}/`)).map((b) => store.delete(b.key)));
}
