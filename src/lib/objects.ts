import areas from "../../data/published/areas.json";
import properties from "../../data/published/properties.json";
import type { PublicObject } from "../types/objects";
import { defaultObjectType, type ObjectType } from "./objectTypes";

const datasets: Record<ObjectType, PublicObject[]> = {
  areas: areas.records as PublicObject[],
  properties: properties.records as PublicObject[],
};

export async function getObjects(
  type: ObjectType = defaultObjectType,
): Promise<PublicObject[]> {
  return datasets[type];
}
