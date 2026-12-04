const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function uploadItemsInChunks({
  userId,
  items,
  chunkSize = 200,
  endpoint = '/api/indibiz',
  retries = 2,
  onProgress,
}) {
  if (!Array.isArray(items) || items.length === 0) {
    return { synced: 0, skipped: 0 };
  }

  let synced = 0;
  const total = items.length;

  for (let i = 0; i < total; i += chunkSize) {
    const batch = items.slice(i, i + chunkSize);
    let lastError = null;
    let success = false;

    for (let attempt = 0; attempt <= retries && !success; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, items: batch }),
        });

        const raw = await res.text();
        let parsed = {};
        if (raw) {
          try {
            parsed = JSON.parse(raw);
          } catch {
            throw new Error(`Respon server bukan JSON (HTTP ${res.status}): ${raw.slice(0, 120)}`);
          }
        }

        if (!res.ok) {
          throw new Error(parsed.message || `HTTP ${res.status}`);
        }

        synced += typeof parsed.count === 'number' ? parsed.count : batch.length;
        success = true;
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await sleep(600 * (attempt + 1));
        }
      }
    }

    if (!success) {
      throw new Error(`Baris ${i + 1}-${Math.min(i + chunkSize, total)}: ${lastError?.message || 'Gagal upload'}`);
    }

    if (onProgress) {
      onProgress(Math.min(i + chunkSize, total), total);
    }
  }

  return { synced, skipped: 0 };
}
