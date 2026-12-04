const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function uploadItemsInChunks({
  userId,
  items,
  upsert = true,
  chunkSize = 200,
  endpoint = '/api/indibiz',
  retries = 2,
  onProgress,
  onError,
}) {
  if (!Array.isArray(items) || items.length === 0) return { synced: 0, skipped: 0 };

  let synced = 0;
  let skipped = 0;
  const total = items.length;

  for (let i = 0; i < total; i += chunkSize) {
    const batch = items.slice(i, i + chunkSize);
    let lastErr = null;
    let ok = false;

    for (let attempt = 0; attempt <= retries && !ok; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, items: batch, upsert }),
        });

        const rawText = await res.text();
        let json = {};
        if (rawText) {
          try {
            json = JSON.parse(rawText);
          } catch {
            throw new Error(`Respons bukan JSON (HTTP ${res.status}): ${rawText.slice(0, 120)}`);
          }
        }

        if (!res.ok) {
          throw new Error(json.message || json.error || `HTTP ${res.status} (body kosong)`);
        }

        synced += typeof json.count === 'number' ? json.count : batch.length;
        skipped += json.skipped || 0;
        ok = true;
      } catch (e) {
        lastErr = e;
        if (attempt < retries) await sleep(800 * (attempt + 1));
      }
    }

    if (!ok) {
      if (onError) onError({ batchIndex: i, batchSize: batch.length, error: lastErr?.message });
      throw new Error(`Gagal pada baris ${i + 1}-${i + batch.length}: ${lastErr?.message}`);
    }
    if (onProgress) onProgress(Math.min(i + batch.length, total), total);
  }
  return { synced, skipped };
}
