interface Manifest { version: number; count: number; parts: { path: string; count: number }[]; sha256: string }
export async function loadArchive(signal: AbortSignal): Promise<unknown[]> {
  const get = async (path: string): Promise<unknown> => {
    const response = await fetch(new URL(path, document.baseURI), { signal, credentials: "same-origin", cache: "no-cache" });
    if (!response.ok) throw new Error("Archive unavailable");
    return response.json();
  };
  const manifest = await get("./data/manifest.json") as Manifest;
  if (manifest.version !== 1 || !Number.isSafeInteger(manifest.count) || manifest.count < 1 ||
      !Array.isArray(manifest.parts) || manifest.parts.length < 1 || manifest.parts.length > 1000 ||
      !/^[a-f0-9]{64}$/.test(manifest.sha256)) throw new Error("Invalid archive manifest");
  const names = new Set<string>();
  for (const part of manifest.parts) {
    if (!/^data\/archive-[0-9]{2,4}\.json$/.test(part.path) || names.has(part.path) ||
        !Number.isSafeInteger(part.count) || part.count < 1) throw new Error("Invalid archive part");
    names.add(part.path);
  }
  const chunks = await Promise.all(manifest.parts.map(async part => {
    const data = await get("./" + part.path);
    if (!Array.isArray(data) || data.length !== part.count) throw new Error("Incomplete archive");
    return data;
  }));
  const records = chunks.flat();
  if (records.length !== manifest.count || new Set(records.map(row => row?.id)).size !== manifest.count)
    throw new Error("Archive count or IDs mismatch");
  if (globalThis.crypto?.subtle) {
    const bytes = new TextEncoder().encode(JSON.stringify(records) + "\n");
    const actual = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2,"0")).join("");
    if (actual !== manifest.sha256) throw new Error("Archive integrity mismatch");
  } else throw new Error("Secure archive integrity check unavailable");
  return records;
}
