export const objectTypes = ["areas", "properties"] as const;
export type ObjectType = (typeof objectTypes)[number];
export const defaultObjectType: ObjectType = "areas";

// Separate static datasets for the two search sections.
export const objectSources: Record<ObjectType, string> = {
  areas: "/areas.json",
  properties: "/properties.json",
};
