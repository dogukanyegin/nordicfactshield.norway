import { CSV_SHA256, parseArchiveCsv, assertArchiveCounts } from "./archive-csv.ts";

export async function loadArchive(signal: AbortSignal): Promise<unknown[]> {
  const response = await fetch(new URL("./data/factshield_rows.csv", document.baseURI), { signal, credentials:"same-origin", cache:"no-cache" });
  if(!response.ok) throw Error("Archive unavailable");
  const bytes = await response.arrayBuffer();
  if(!globalThis.crypto?.subtle) throw Error("Secure archive integrity check unavailable");
  const actual = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b=>b.toString(16).padStart(2,"0")).join("");
  if(actual!==CSV_SHA256) throw Error("CSV integrity mismatch");
  const rows = parseArchiveCsv(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  assertArchiveCounts(rows);
  return rows;
}
