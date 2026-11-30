/** Website model mapped from public SOAP detail responses. */
export interface CommonDetails {
  totalAreaM2: number | null;
  availableAreaM2: number | null;
  locationCategory: string | null;
  ownershipCategory: string | null;
  transactionType: string | null;
  status: string | null;
  landUseCategory: string | null;
  landUsePlanningStatus: string | null;
  contamination: string | null;
  desiredSettlement: string | null;
}
export interface TransportConnection {
  kind: "station" | "federalRoad" | "motorway" | "airport";
  name: string | null;
  distanceKm: number | null;
  notes: string | null;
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
export interface ObjectContact {
  name: string | null;
  organization: string | null;
  role: string | null;
  type: string | null;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  phone: string | null;
  mobile: string | null;
  fax: string | null;
  email: string | null;
  website: string | null;
}
export interface RegionProfile {
  name: string | null;
  description: string;
}
export interface ObjectFile {
  key: string;
  sha256: string;
  kind: "image" | "document";
  mimeType: string;
  size: number;
  name: string;
  description: string | null;
  url: string;
}
interface ObjectBase {
  id: string;
  sourceId: string | null;
  name: string;
  description: string | null;
  contacts: ObjectContact[];
  regionProfiles: RegionProfile[];
  files: ObjectFile[];
  transportConnections: TransportConnection[];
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
