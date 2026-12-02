import test from "node:test";
import assert from "node:assert/strict";
import { mapSoapObject } from "../src/lib/soapObjects.ts";

test("maps SOAP decimals, county code and area prices with their actual units", () => {
  const object = mapSoapObject(
    {
      identifier: 60006002,
      areaName: "Test area",
      showInInternet: true,
      areaGross: 41500,
      priceMin: "12.50",
      areaCommunities: [
        { community: { identifier: "1462660060", communityName: "Boxberg" } },
      ],
    },
    "areas",
    { 14626: "Görlitz" },
  );
  assert.equal(object.id, "area-60006002");
  assert.equal(object.district, "Görlitz");
  assert.equal(object.details.purchasePricePerM2MinEur, 12.5);
  assert.equal(object.details.purchasePriceMinEur, null);
  assert.equal(object.details.availableAreaM2, null);
});

test("keeps anonymous addresses hidden and unknown construction year empty", () => {
  const object = mapSoapObject(
    {
      identifier: 1,
      realEstateName: "Building",
      showInInternet: true,
      anonymizeAddress: true,
      addressStreet: "Private street",
      addressCity: "Private city",
      yearOfConstruction: 0,
      totalAmountOfSpace: "4140.00",
    },
    "properties",
  );
  assert.deepEqual(object.address, {
    street: null,
    postalCode: null,
    city: null,
  });
  assert.equal(object.details.constructionYear, null);
  assert.equal(object.details.totalAreaM2, 4140);
});

test("rejects unpublished or malformed API records", () => {
  for (const value of [
    null,
    {},
    { identifier: 1, areaName: "Hidden", showInInternet: false },
  ]) {
    assert.throws(() => mapSoapObject(value, "areas"));
  }
});

test("maps only released contacts, normalizes websites and orders the local contact first", () => {
  const contact = (type, sortOrder, data, released = true) => ({
    showInInternet: released,
    areaContactType: { areaContactType: type, sortOrder },
    areaContactData: data,
  });
  const result = mapSoapObject(
    {
      identifier: 1,
      areaName: "Area",
      showInInternet: true,
      areaCompanyContacts: [
        contact("Eigentümer", 2, {
          companyName: "Owner",
          homepage: "javascript:alert(1)",
        }),
        contact("Kontakt", 1, {
          firstName: "Anna",
          lastName: "Test",
          companyName: "Town",
          homepage: "www.example.org",
          contactFunction: { contactFunction: "- keine Angabe -" },
        }),
        contact("Kontakt", 1, { eMail: "hidden@example.org" }, false),
      ],
    },
    "areas",
  );
  assert.equal(result.contacts.length, 2);
  assert.equal(result.contacts[0].name, "Anna Test");
  assert.equal(result.contacts[0].website, "https://www.example.org/");
  assert.equal(result.contacts[0].role, null);
  assert.equal(result.contacts[1].website, null);
});

test("supports real-estate contact DTOs and omits empty or repeated regional profiles", () => {
  const base = {
    identifier: 1,
    realEstateName: "Building",
    showInInternet: true,
    community: {
      communityName: "Town",
      characteristics: "Regional text\n\nMore text",
    },
    realEstateCompanyContacts: [
      {
        showInInternet: true,
        realEstateContactType: { realEstateContactType: "Kontakt" },
        realEstateContactData: {
          companyName: "Council",
          phoneDirectDial: "0123",
        },
      },
    ],
  };
  const object = mapSoapObject(base, "properties");
  assert.equal(object.contacts[0].organization, "Council");
  assert.equal(
    object.regionProfiles[0].description,
    "Regional text\n\nMore text",
  );
  const community = { communityName: "Town", characteristics: "Text" };
  const area = mapSoapObject(
    {
      identifier: 2,
      areaName: "Area",
      showInInternet: true,
      areaCommunities: [
        { community },
        { community },
        { community: { characteristics: "  " } },
      ],
    },
    "areas",
  );
  assert.equal(area.regionProfiles.length, 1);
});

test("retains multiple published transport links, zero distances and valid contamination data", () => {
  const transport = (category, name, distance, released = true) => ({
    transportCat: { transportCat: category },
    transportCatName: name,
    transportCatDistance: distance,
    useTransportCatInternet: released,
  });
  const object = mapSoapObject(
    {
      identifier: 1,
      areaName: "Area",
      showInInternet: true,
      areaAvailable: 0,
      wasteDepositStatus: { wasteDepositStatus: "Altlastenverdacht" },
      desiredSettlement: "Bikehotel, Gastro",
      areaTransportCats: [
        transport("Bahnhof", "Station", "0.0"),
        transport("Internationaler Flughafen", "Airport 1", "89.0"),
        transport("Regionaler Flughafen", "Airport 2", "130.0"),
        transport("Autobahn", "Hidden", "1.0", false),
        transport("Bundesstraße", "B 1", "-1"),
      ],
    },
    "areas",
  );
  assert.equal(object.transportConnections.length, 4);
  assert.equal(object.transportConnections[0].distanceKm, 0);
  assert.equal(
    object.transportConnections.filter((item) =>
      item.category?.includes("Flughafen"),
    ).length,
    2,
  );
  assert.equal(object.transportConnections.at(-1).distanceKm, null);
  assert.equal(object.details.contamination, "Altlastenverdacht");
  assert.equal(object.details.desiredSettlement, "Bikehotel, Gastro");
  assert.equal(object.details.availableAreaM2, 0);
  const building = mapSoapObject(
    {
      identifier: 2,
      realEstateName: "Building",
      showInInternet: true,
      realEstateTransportCats: [transport("Autobahn", "A 4", "25.0")],
      wasteDepositStatus: { wasteDepositStatus: "- keine Angabe -" },
    },
    "properties",
  );
  assert.equal(building.transportConnections[0].category, "Autobahn");
  assert.equal(building.details.contamination, null);
  assert.equal(building.details.desiredSettlement, null);
});

test("exposes local asset URLs and rejects unsafe file metadata", async () => {
  const { mapSoapFile } = await import("../src/lib/soapObjects.ts");
  const hash = "a".repeat(64);
  const asset = {
    key: `${hash}.jpg`,
    sha256: hash,
    size: 100,
    mimeType: "image/jpeg",
    kind: "image",
    name: "photo.jpg",
    url: "https://untrusted.invalid/file",
  };
  assert.equal(mapSoapFile(asset).url, `/object-files/${hash}.jpg`);
  for (const invalid of [
    { ...asset, key: "../file.jpg" },
    { ...asset, mimeType: "text/html" },
    { ...asset, sha256: "b".repeat(64) },
    { ...asset, size: 0 },
    { ...asset, kind: "document" },
  ]) {
    assert.throws(() => mapSoapFile(invalid));
  }
});

test("preserves public transport, rail connections and future SOAP categories generically", () => {
  const connection = (id, category, sortOrder, published = true) => ({
    transportCat: { identifier: id, transportCat: category, sortOrder },
    transportCatName: `${category} connection`,
    transportCatDistance: "0.5",
    transportCatRemarks: "Note",
    useTransportCatInternet: published,
  });
  const mapped = mapSoapObject(
    {
      identifier: 1,
      areaName: "Area",
      showInInternet: true,
      areaTransportCats: [
        connection(999, "Neue Verkehrskategorie", 3),
        connection(1, "öffentlicher Nahverkehr", 1),
        connection(17, "Gleisanschluß", 2),
        connection(888, "Hidden", 4, false),
        {
          transportCat: {
            identifier: 777,
            transportCat: "Nur Kategorie",
            sortOrder: 5,
          },
          useTransportCatInternet: true,
        },
      ],
    },
    "areas",
  );
  assert.deepEqual(
    mapped.transportConnections.map((item) => item.categoryId),
    [1, 17, 999, 777],
  );
  assert.equal(
    mapped.transportConnections[0].category,
    "öffentlicher Nahverkehr",
  );
  assert.equal(
    mapped.transportConnections[2].category,
    "Neue Verkehrskategorie",
  );
  assert.equal(mapped.transportConnections[2].notes, "Note");
  assert.equal(mapped.transportConnections[2].distanceKm, 0.5);
  assert.equal("kind" in mapped.transportConnections[0], false);
  const building = mapSoapObject(
    {
      identifier: 2,
      realEstateName: "Building",
      showInInternet: true,
      realEstateTransportCats: [connection(999, "Neue Verkehrskategorie", 0)],
    },
    "properties",
  );
  assert.equal(building.transportConnections[0].categoryId, 999);
});

test("uses original file names within object paths and disambiguates duplicates", async () => {
  const { mapSoapFiles } = await import("../src/lib/soapObjects.ts");
  const asset = (hash, name) => ({
    key: `${hash}.jpg`,
    sha256: hash,
    name,
    size: 100,
    mimeType: "image/jpeg",
    kind: "image",
  });
  const a = "a".repeat(64),
    b = "b".repeat(64);
  assert.equal(
    mapSoapFiles([asset(a, "C:\\bilder\\Ansicht Süd.jpg")], "areas", "123")[0]
      .url,
    "/object-files/areas/123/Ansicht%20S%C3%BCd.jpg",
  );
  const duplicates = mapSoapFiles(
    [asset(a, "photo.jpg"), asset(b, "photo.jpg")],
    "areas",
    "123",
  );
  assert.notEqual(duplicates[0].url, duplicates[1].url);
  assert.ok(duplicates[0].url.endsWith(`photo-${a}.jpg`));
  assert.equal(
    mapSoapFiles([asset(a, "../photo.jpg")], "properties", "456")[0].url,
    "/object-files/properties/456/photo.jpg",
  );
});
