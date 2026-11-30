import { createHash } from "node:crypto";
import type { ObjectType } from "./objectTypes";
import { mapSoapFile } from "./soapObjects";
import type { ObjectFile } from "../types/objects";

interface Entry {
  file: ObjectFile;
  source: string;
  promise?: Promise<Uint8Array>;
}
const state = globalThis as typeof globalThis & {
  __objectFileRegistry?: Map<string, Entry>;
};
const registry = (state.__objectFileRegistry ??= new Map());

export function registerObjectFiles(
  records: Record<string, unknown>[],
  endpoint: URL,
  type: ObjectType,
) {
  for (const record of records) {
    if (!Array.isArray(record.files))
      throw new Error(
        "API file metadata is missing. Refresh the SOAP snapshot once.",
      );
    for (const value of record.files) {
      const file = mapSoapFile(value);
      const source = new URL("file.php", endpoint);
      source.search = new URLSearchParams({
        type,
        object: String(record.identifier),
        key: file.key,
      }).toString();
      const current = registry.get(file.key);
      if (!current || current.source !== source.href)
        registry.set(file.key, { file, source: source.href });
    }
  }
}

export async function downloadObjectFile(key: string): Promise<Uint8Array> {
  const entry = registry.get(key);
  if (!entry) throw new Error("Object file was not registered by the API.");
  if (!entry.promise) {
    entry.promise = (async () => {
      const response = await fetch(entry.source, {
        signal: AbortSignal.timeout(900_000),
      });
      if (!response.ok)
        throw new Error(
          `Object file download failed (HTTP ${response.status}).`,
        );
      if (
        response.headers.get("content-type")?.split(";")[0] !==
        entry.file.mimeType
      )
        throw new Error("Object file MIME type mismatch.");
      if (Number(response.headers.get("content-length")) > 20 * 1024 * 1024)
        throw new Error("Object file is too large.");
      const reader = response.body?.getReader();
      if (!reader) throw new Error("Object file body missing.");
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 20 * 1024 * 1024) {
          await reader.cancel();
          throw new Error("Object file is too large.");
        }
        chunks.push(value);
      }
      const bytes = Buffer.concat(chunks);
      if (
        bytes.length !== entry.file.size ||
        createHash("sha256").update(bytes).digest("hex") !== entry.file.sha256
      ) {
        throw new Error("Object file integrity check failed.");
      }
      return bytes;
    })().catch((error) => {
      entry.promise = undefined;
      throw error;
    });
  }
  return entry.promise;
}
