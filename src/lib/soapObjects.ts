import type {
  ObjectContact,
  ObjectFile,
  PublicObject,
  RegionProfile,
  TransportConnection,
} from "../types/objects";
import type { ObjectType } from "./objectTypes";

type Fields = Record<string, unknown>;
const fields = (value: unknown): Fields =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Fields)
    : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;
const number = (value: unknown): number | null => {
  if (
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "")
  )
    return null;
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : NaN;
  return Number.isFinite(parsed) ? parsed : null;
};
const label = (value: unknown, key: string) => text(fields(value)[key]);

export function mapSoapFile(value: unknown): ObjectFile {
  const file = fields(value);
  const key = text(file.key);
  const mime = text(file.mimeType);
  const expected: Record<string, string> = {
    jpg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
    pdf: "application/pdf",
  };
  const match = key?.match(/^([a-f0-9]{64})\.(jpg|png|gif|webp|pdf)$/);
  const size = number(file.size);
  if (
    !match ||
    file.sha256 !== match[1] ||
    mime !== expected[match[2]] ||
    size === null ||
    !Number.isInteger(size) ||
    size <= 0 ||
    size > 20 * 1024 * 1024 ||
    file.kind !== (match[2] === "pdf" ? "document" : "image")
  )
    throw new Error("Invalid API file metadata.");
  return {
    key: key!,
    sha256: match[1],
    mimeType: mime!,
    kind: file.kind,
    size,
    name: text(file.name) ?? key!,
    description: text(file.description),
    url: `/object-files/${key}`,
  };
}

export function mapSoapFiles(
  values: unknown[],
  type: string,
  objectId: string,
): ObjectFile[] {
  const files = values.map(mapSoapFile);
  const names = files.map((file) => {
    const basename = file.name.replace(/\\/g, "/").split("/").pop() ?? "";
    return (
      basename
        .replace(/[<>:"/\\|?*#%\x00-\x1f]/g, "_")
        .replace(/^\.+/, "_")
        .trim() || file.key
    );
  });
  return files.map((file, index) => {
    let name = names[index];
    if (
      names.filter(
        (candidate) => candidate.toLowerCase() === name.toLowerCase(),
      ).length > 1
    ) {
      const dot = name.lastIndexOf(".");
      name =
        dot > 0
          ? `${name.slice(0, dot)}-${file.sha256}${name.slice(dot)}`
          : `${name}-${file.sha256}`;
    }
    return {
      ...file,
      url: `/object-files/${type}/${objectId}/${encodeURIComponent(name)}`,
    };
  });
}

const meaningful = (value: unknown) => {
  const result = text(value);
  return result && !/^[-–]?\s*keine (angabe|zuordnung)\s*[-–]?$/i.test(result)
    ? result
    : null;
};
const website = (value: unknown): string | null => {
  const raw = text(value);
  if (!raw) return null;
  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`,
    );
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

function contactsFromSoap(row: Fields, type: ObjectType): ObjectContact[] {
  return list(
    type === "areas" ? row.areaCompanyContacts : row.realEstateCompanyContacts,
  )
    .map(fields)
    .filter((contact) => contact.showInInternet === true)
    .sort(
      (a, b) =>
        (number(
          fields(a.areaContactType ?? a.realEstateContactType).sortOrder,
        ) ?? 0) -
        (number(
          fields(b.areaContactType ?? b.realEstateContactType).sortOrder,
        ) ?? 0),
    )
    .filter(
      (contact) =>
        fields(contact.areaContactType ?? contact.realEstateContactType)
          .showInInternet !== false,
    )
    .map((contact) => {
      const data = fields(
        contact.areaContactData ?? contact.realEstateContactData,
      );
      const contactType = fields(
        contact.areaContactType ?? contact.realEstateContactType,
      );
      return {
        name:
          [text(data.academicTitle), text(data.firstName), text(data.lastName)]
            .filter(Boolean)
            .join(" ") || null,
        organization: text(data.companyName),
        role:
          meaningful(data.titleInCompany) ??
          meaningful(fields(data.contactFunction).contactFunction),
        type: meaningful(
          contactType.areaContactType ?? contactType.realEstateContactType,
        ),
        street: text(data.street),
        postalCode: text(data.zipCode),
        city: text(data.city),
        phone: text(data.phoneDirectDial),
        mobile: text(data.phoneMobile),
        fax: text(data.fax),
        email: text(data.eMail),
        website: website(data.homepage),
      };
    })
    .filter((contact) =>
      Object.entries(contact).some(
        ([key, value]) => key !== "type" && value !== null,
      ),
    );
}

function profilesFromSoap(row: Fields, type: ObjectType): RegionProfile[] {
  const communities =
    type === "areas"
      ? list(row.areaCommunities).map((item) => fields(fields(item).community))
      : [fields(row.community)];
  const seen = new Set<string>();
  return communities.flatMap((community) => {
    const description = text(community.characteristics);
    const name = text(community.communityName);
    const key = `${name}\n${description}`;
    if (!description || seen.has(key)) return [];
    seen.add(key);
    return [{ name, description }];
  });
}

function transportFromSoap(
  row: Fields,
  type: ObjectType,
): TransportConnection[] {
  return list(
    type === "areas" ? row.areaTransportCats : row.realEstateTransportCats,
  )
    .map(fields)
    .filter((item) => item.useTransportCatInternet === true)
    .sort(
      (a, b) =>
        (number(a.sortOrder) ?? number(fields(a.transportCat).sortOrder) ?? 0) -
        (number(b.sortOrder) ?? number(fields(b.transportCat).sortOrder) ?? 0),
    )
    .map((item) => {
      const category = fields(item.transportCat);
      const distance = number(item.transportCatDistance);
      const connection = {
        categoryId: number(category.identifier),
        category: meaningful(category.transportCat),
        name: meaningful(item.transportCatName),
        distanceKm: distance !== null && distance >= 0 ? distance : null,
        notes: meaningful(item.transportCatRemarks),
      };
      return connection;
    });
}

/** Map public SOAP details to the fields currently rendered by the website. */
export function mapSoapObject(
  value: unknown,
  type: ObjectType,
  districts: Record<string, string> = {},
): PublicObject {
  const row = fields(value);
  const identifier = number(row.identifier);
  const name = text(type === "areas" ? row.areaName : row.realEstateName);
  if (
    identifier === null ||
    !Number.isInteger(identifier) ||
    !name ||
    row.showInInternet !== true
  ) {
    throw new Error(`Invalid public SOAP object (${type}).`);
  }
  const community =
    type === "areas"
      ? fields(fields(list(row.areaCommunities)[0]).community)
      : fields(row.community);
  const address = fields(row.areaLocation);
  const anonymous = row.anonymizeAddress === true;
  const common = {
    id: `${type === "areas" ? "area" : "property"}-${identifier}`,
    sourceId: text(row.idnumber) ?? String(identifier),
    name,
    description: text(
      type === "areas" ? row.characterisation : row.realEstateDescription,
    ),
    contacts: contactsFromSoap(row, type),
    regionProfiles: profilesFromSoap(row, type),
    files: mapSoapFiles(list(row.files), type, String(row.identifier)),
    transportConnections: transportFromSoap(row, type),
    address: {
      street: anonymous
        ? null
        : text(type === "areas" ? address.street : row.addressStreet),
      postalCode: anonymous
        ? null
        : text(type === "areas" ? address.zipCode : row.addressZipCode),
      city: anonymous
        ? null
        : text(type === "areas" ? address.city : row.addressCity),
    },
    municipality: text(community.communityName),
    district: districts[String(community.identifier ?? "").slice(0, 5)] ?? null,
    category:
      type === "areas"
        ? label(row.typeOfArea, "typeOfArea")
        : label(row.typeOfRealEstate, "typeOfRealEstate"),
    coordinates: null,
  };
  const details = {
    totalAreaM2: number(
      type === "areas" ? row.areaGross : row.totalAmountOfSpace,
    ),
    availableAreaM2: number(
      type === "areas" ? row.areaAvailable : row.spaceAvailable,
    ),
    locationCategory: label(row.locationCategory, "locationCategory"),
    ownershipCategory: label(row.ownership, "ownership"),
    transactionType: label(row.objectType, "objectType"),
    status: null,
    landUseCategory: label(row.landUsePlanCategory, "planningCategory"),
    landUsePlanningStatus: label(row.landUsePlanStatus, "planningStatus"),
    contamination: meaningful(
      fields(row.wasteDepositStatus).wasteDepositStatus,
    ),
    desiredSettlement: meaningful(row.desiredSettlement),
  };
  if (type === "areas") {
    const plans = list(row.areaDevPlans).map(fields);
    const planLabels = (key: string, name: string) => {
      const labels = plans
        .map((plan) => label(plan[key], name))
        .filter(Boolean);
      return labels.length ? [...new Set(labels)].join(", ") : null;
    };
    return {
      ...common,
      type,
      details: {
        ...details,
        purchasePriceMinEur: null,
        purchasePriceMaxEur: null,
        purchasePricePerM2MinEur: number(row.priceMin),
        purchasePricePerM2MaxEur: number(row.priceMax),
        netBuildingAreaM2: number(row.areaNet),
        largestAreaM2: number(row.largestPart),
        smallestAreaM2: number(row.leastPart),
        usableAreaM2: null,
        parentArea: null,
        cadastralDistrict: anonymous ? null : text(address.boundary),
        developmentPlanCategory: planLabels(
          "devPlanCategory",
          "planningCategory",
        ),
        developmentPlanStatus: planLabels("devPlanStatus", "planningStatus"),
        usageType: null,
        usageCategory: null,
        usageNotes: text(row.usageRestraints),
      },
    };
  }
  const year = number(row.yearOfConstruction);
  return {
    ...common,
    type,
    details: {
      ...details,
      constructionYear: year && year > 0 ? year : null,
      rentPerM2MinEur: number(row.leasePerSqmMin),
      rentPerM2MaxEur: number(row.leasePerSqmMax),
      purchasePriceEur: number(row.totalPrice),
      buildingCondition: label(
        row.constructionalCondition,
        "constructionalCondition",
      ),
      areaAssignment: null,
    },
  };
}
