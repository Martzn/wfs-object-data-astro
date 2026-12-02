import { defaultObjectType, type ObjectType } from "./objectTypes";
import { defaultLocale, type Locale } from "../i18n/config";
import { objectPath } from "../i18n/paths";

import type { PublicObject } from "../types/objects";
export type SearchObject = PublicObject;
export const sortKeys = ["name", "city", "district", "totalArea"] as const;
export type SortKey = (typeof sortKeys)[number];
export interface SortState {
  key: SortKey | null;
  direction: "asc" | "desc";
}
export function readSort(params: URLSearchParams): SortState {
  const value = params.get("sort");
  return {
    key: sortKeys.includes(value as SortKey) ? (value as SortKey) : null,
    direction: params.get("order") === "desc" ? "desc" : "asc",
  };
}

export function sortObjects(
  objects: SearchObject[],
  sorting: SortState,
  locale: Locale,
): SearchObject[] {
  const key = sorting.key;
  if (!key) return objects;
  const collator = new Intl.Collator(locale, {
    sensitivity: "base",
    numeric: true,
  });
  const value = (object: SearchObject) =>
    key === "totalArea"
      ? object.details.totalAreaM2
      : key === "city"
        ? object.address.city
        : object[key];
  return [...objects].sort((a, b) => {
    const first = value(a),
      second = value(b);
    const missing = (item: unknown) =>
      item === null ||
      item === undefined ||
      item === "" ||
      (typeof item === "number" && !Number.isFinite(item));
    if (missing(first) || missing(second))
      return Number(missing(first)) - Number(missing(second));
    const comparison =
      typeof first === "number" && typeof second === "number"
        ? first - second
        : collator.compare(String(first), String(second));
    return sorting.direction === "asc" ? comparison : -comparison;
  });
}

export const filterKeys = [
  "q",
  "district",
  "municipality",
  "location",
  "ownership",
  "minArea",
  "maxArea",
  "maxMotorwayKm",
  "maxAirportKm",
] as const;
export type SearchCriteria = Record<(typeof filterKeys)[number], string>;
export function emptyCriteria(): SearchCriteria {
  return {
    q: "",
    district: "",
    municipality: "",
    location: "",
    ownership: "",
    minArea: "",
    maxArea: "",
    maxMotorwayKm: "",
    maxAirportKm: "",
  };
}

/** Only carry supported search criteria, never arbitrary URL parameters. */
export function searchParams(params: URLSearchParams): URLSearchParams {
  const result = new URLSearchParams();
  for (const key of filterKeys) {
    const value = params.get(key);
    if (value?.trim()) result.set(key, value);
  }
  const sorting = readSort(params);
  if (sorting.key) {
    result.set("sort", sorting.key);
    result.set("order", sorting.direction);
  }
  return result;
}

export function objectSearchUrl(
  id: string,
  params: URLSearchParams,
  locale: Locale = defaultLocale,
  type: ObjectType = defaultObjectType,
): string {
  const context = searchParams(params);
  const page = parsePage(params.get("page"));
  if (page > 1) context.set("page", String(page));
  return `${objectPath(id, locale, type)}${context.size ? `?${context}` : ""}`;
}

export const PAGE_SIZE = 10;

export function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function normalizeSearch(value: string): string {
  return value
    .toLocaleLowerCase("de")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss");
}

export function objectSearchText(object: SearchObject): string {
  return normalizeSearch(
    [
      object.id,
      object.name,
      object.description,
      object.category,
      object.district,
      object.municipality,
      object.address.street,
      object.address.postalCode,
      object.address.city,
    ].join(" "),
  );
}

function numericBound(value: string): number | null {
  if (!value.trim()) return null;
  if (!/^\d+(?:[.,]\d+)?$/.test(value.trim())) return NaN;
  const number = Number(value.trim().replace(",", "."));
  return Number.isFinite(number) ? number : NaN;
}

export function validAreaRange(criteria: SearchCriteria): boolean {
  const min = numericBound(criteria.minArea),
    max = numericBound(criteria.maxArea);
  return (
    !Number.isNaN(min) &&
    !Number.isNaN(max) &&
    (min === null || max === null || min <= max)
  );
}

export function validDistances(criteria: SearchCriteria): boolean {
  return (
    !Number.isNaN(numericBound(criteria.maxMotorwayKm)) &&
    !Number.isNaN(numericBound(criteria.maxAirportKm))
  );
}

export function filterObjects(
  objects: SearchObject[],
  criteria: SearchCriteria,
) {
  if (!validAreaRange(criteria) || !validDistances(criteria)) return [];
  const min = numericBound(criteria.minArea),
    max = numericBound(criteria.maxArea);
  const maxMotorway = numericBound(criteria.maxMotorwayKm);
  const maxAirport = numericBound(criteria.maxAirportKm);
  const terms = normalizeSearch(criteria.q).split(/\s+/).filter(Boolean);
  return objects.filter((object) => {
    if (criteria.district && object.district !== criteria.district)
      return false;
    if (criteria.municipality && object.municipality !== criteria.municipality)
      return false;
    if (
      criteria.location &&
      object.details.locationCategory !== criteria.location
    )
      return false;
    if (
      criteria.ownership &&
      object.details.ownershipCategory !== criteria.ownership
    )
      return false;
    const area = object.details.totalAreaM2;
    // Unknown sizes do not match a requested size range.
    if ((min !== null || max !== null) && (area === null || area <= 0))
      return false;
    if (min !== null && area !== null && area < min) return false;
    if (max !== null && area !== null && area > max) return false;
    for (const [isCategory, limit] of [
      [
        (connection: SearchObject["transportConnections"][number]) =>
          connection.categoryId === 14 ||
          connection.category?.toLocaleLowerCase("de") === "autobahn",
        maxMotorway,
      ],
      [
        (connection: SearchObject["transportConnections"][number]) =>
          connection.categoryId === 2 ||
          connection.category?.toLocaleLowerCase("de").includes("flughafen") ===
            true,
        maxAirport,
      ],
    ] as const) {
      if (
        limit !== null &&
        !object.transportConnections.some(
          (connection) =>
            isCategory(connection) &&
            connection.distanceKm !== null &&
            Number.isFinite(connection.distanceKm) &&
            connection.distanceKm >= 0 &&
            connection.distanceKm <= limit,
        )
      )
        return false;
    }
    const text = objectSearchText(object);
    return terms.every((term) => text.includes(term));
  });
}
