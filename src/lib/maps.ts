import type { PublicObject } from "../types/objects";
import type { Locale } from "../i18n/config";

export function objectMapUrl(
  object: PublicObject,
  locale: Locale,
): string | null {
  const address = [
    object.address.street,
    object.address.postalCode,
    object.address.city,
  ]
    .filter(Boolean)
    .join(", ");
  const query = object.coordinates
    ? `${object.coordinates.latitude},${object.coordinates.longitude}`
    : object.address.city
      ? `${address}, Sachsen, Deutschland`
      : null;
  return query
    ? `https://maps.google.com/maps?${new URLSearchParams({ q: query, z: object.address.street || object.coordinates ? "15" : "12", output: "embed", hl: locale })}`
    : null;
}
