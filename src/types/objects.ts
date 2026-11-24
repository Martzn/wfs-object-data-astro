/** Shared model for the current curated JSON datasets. */
export interface CommonDetails {
  totalAreaM2: number | null;
  availableAreaM2: number | null;
  locationCategory: string | null;
  ownershipCategory: string | null;
  transactionType: string | null;
  status: string | null;
  landUseCategory: string | null;
  landUsePlanningStatus: string | null;
}
export interface AreaDetails extends CommonDetails {
  purchasePriceMinEur: number | null;
  purchasePriceMaxEur: number | null;
  purchasePricePerM2MinEur: number | null;
  purchasePricePerM2MaxEur: number | null;
  netBuildingAreaM2: number | null;
  largestAreaM2: number | null;
  smallestAreaM2: number | null;
  usableAreaM2: number | null;
  parentArea: string | null;
  cadastralDistrict: string | null;
  developmentPlanCategory: string | null;
  developmentPlanStatus: string | null;
  usageType: string | null;
  usageCategory: string | null;
  usageNotes: string | null;
}
export interface PropertyDetails extends CommonDetails {
  constructionYear: number | null;
  rentPerM2MinEur: number | null;
  rentPerM2MaxEur: number | null;
  purchasePriceEur: number | null;
  buildingCondition: string | null;
  areaAssignment: string | null;
}
interface ObjectBase {
  id: string;
  sourceId: string | null;
  name: string;
  description: string | null;
  address: {
    street: string | null;
    postalCode: string | null;
    city: string | null;
  };
  district: string | null;
  municipality: string | null;
  category: string | null;
  coordinates: { latitude: number; longitude: number } | null;
}
export type PublicObject = ObjectBase &
  (
    | { type: "areas"; details: AreaDetails }
    | { type: "properties"; details: PropertyDetails }
  );
export interface ObjectDataset<T extends PublicObject = PublicObject> {
  schemaVersion: 1;
  type: "areas" | "properties";
  records: T[];
}
