import type { PublicObject } from "../types/objects";
import { defaultObjectType, type ObjectType } from "./objectTypes";
import { registerObjectFiles } from "./objectFiles";
import { mapSoapObject } from "./soapObjects";

// Share pending requests across route modules; builds keep one snapshot per type.
const state = globalThis as typeof globalThis & {
  __objectApiCache?: Map<
    ObjectType,
    { expires: number; promise: Promise<PublicObject[]> }
  >;
};
const cache = (state.__objectApiCache ??= new Map());

export async function getObjects(
  type: ObjectType = defaultObjectType,
): Promise<PublicObject[]> {
  const cached = cache.get(type);

  if (cached && cached.expires > Date.now()) {
    return cached.promise;
  }

  const promise = loadObjects(type);
  const entry = {
    expires: import.meta.env.DEV ? Date.now() + 60_000 : Infinity,
    promise,
  };
  cache.set(type, entry);
  try {
    return await promise;
  } catch (error) {
    if (cache.get(type) === entry) cache.delete(type);
    throw error;
  }
}

async function loadObjects(type: ObjectType): Promise<PublicObject[]> {
  const endpoint = import.meta.env.OBJECT_API_URL;
  if (!endpoint)
    throw new Error(
      "OBJECT_API_URL is missing. Configure the PHP API in .env.",
    );
  const url = new URL(endpoint);
  url.searchParams.set("type", type);
  const response = await fetch(url, { signal: AbortSignal.timeout(900_000) });
  if (!response.ok)
    throw new Error(`Object API failed (${type}, HTTP ${response.status}).`);
  const dataset = await response.json();
  if (
    dataset?.schemaVersion !== 1 ||
    dataset.filesVersion !== 1 ||
    dataset.type !== type ||
    !Array.isArray(dataset.records) ||
    !dataset.lookups?.districts ||
    typeof dataset.lookups.districts !== "object" ||
    Array.isArray(dataset.lookups.districts) ||
    !Object.values(dataset.lookups.districts).every(
      (value) => typeof value === "string",
    )
  ) {
    throw new Error(`Invalid object API dataset (${type}).`);
  }
  registerObjectFiles(dataset.records, url, type);
  const records = dataset.records.map((record: unknown) =>
    mapSoapObject(record, type, dataset.lookups.districts),
  );
  if (
    new Set(records.map((record: PublicObject) => record.id)).size !==
    records.length
  ) {
    throw new Error(`Duplicate object API identifiers (${type}).`);
  }
  return records;
}
