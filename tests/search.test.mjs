import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { mapSoapObject } from "../src/lib/soapObjects.ts";

// Bundle the same TypeScript modules as the client to resolve extensionless imports.
const bundle = await build({
  entryPoints: ["src/lib/search.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const {
  emptyCriteria,
  filterObjects,
  searchParams,
  objectSearchUrl,
  validDistances,
  sortObjects,
  readSort,
} = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);
const object = (id, connections) =>
  mapSoapObject(
    {
      identifier: id,
      areaName: `Area ${id}`,
      showInInternet: true,
      areaTransportCats: connections.map(([category, distance]) => ({
        transportCat: { transportCat: category },
        transportCatDistance: distance,
        useTransportCatInternet: true,
      })),
    },
    "areas",
  );
const records = [
  object(1, [
    ["Autobahn", "20"],
    ["Internationaler Flughafen", "130"],
    ["Internationaler Flughafen", "50"],
  ]),
  object(2, [
    ["Autobahn", "0"],
    ["Internationaler Flughafen", "89"],
  ]),
  object(3, [["Autobahn", null]]),
];
const search = (values) =>
  filterObjects(records, { ...emptyCriteria(), ...values }).map(
    (row) => row.id,
  );

test("maximum distance is inclusive and any matching airport qualifies", () => {
  assert.deepEqual(search({ maxMotorwayKm: "20", maxAirportKm: "50" }), [
    "area-1",
  ]);
  assert.deepEqual(search({ maxMotorwayKm: "0" }), ["area-2"]);
  assert.deepEqual(search({ maxMotorwayKm: "19,5" }), ["area-2"]);
});

test("unknown distances are excluded only when that filter is active", () => {
  assert.equal(search({}).length, 3);
  assert.equal(search({ maxAirportKm: "100" }).length, 2);
  assert.deepEqual(search({ maxAirportKm: "2" }), []);
});

test("invalid URL values do not silently disable distance filtering", () => {
  for (const value of ["-1", "NaN", "Infinity", "abc"]) {
    assert.equal(
      validDistances({ ...emptyCriteria(), maxAirportKm: value }),
      false,
    );
    assert.deepEqual(search({ maxAirportKm: value }), []);
  }
});

test("distance filters survive detail links and reset to empty values", () => {
  const params = searchParams(
    new URLSearchParams("maxMotorwayKm=20&maxAirportKm=50&unexpected=1"),
  );
  assert.equal(params.get("maxAirportKm"), "50");
  assert.equal(params.has("unexpected"), false);
  const url = objectSearchUrl("area-1", params, "de", "areas");
  assert.ok(url.includes("maxMotorwayKm=20"));
  assert.ok(url.includes("maxAirportKm=50"));
  assert.equal(emptyCriteria().maxAirportKm, "");
  assert.equal(emptyCriteria().maxMotorwayKm, "");
});

test("sorts numbers numerically, keeps missing values last and leaves input unchanged", () => {
  const small = {
    ...records[0],
    id: "small",
    details: { ...records[0].details, totalAreaM2: 20 },
  };
  const large = {
    ...records[0],
    id: "large",
    details: { ...records[0].details, totalAreaM2: 100 },
  };
  const missing = {
    ...records[0],
    id: "missing",
    details: { ...records[0].details, totalAreaM2: null },
  };
  const source = [missing, large, small];
  assert.deepEqual(
    sortObjects(source, { key: "totalArea", direction: "asc" }, "de").map(
      (x) => x.id,
    ),
    ["small", "large", "missing"],
  );
  assert.deepEqual(
    sortObjects(source, { key: "totalArea", direction: "desc" }, "de").map(
      (x) => x.id,
    ),
    ["large", "small", "missing"],
  );
  assert.deepEqual(
    source.map((x) => x.id),
    ["missing", "large", "small"],
  );
  assert.equal(
    sortObjects(source, { key: null, direction: "asc" }, "de"),
    source,
  );
});

test("sorts names naturally and distinguishes the city from the district", () => {
  const source = [
    {
      ...records[0],
      name: "Area 10",
      address: { ...records[0].address, city: "Zwickau" },
      district: "Bautzen",
    },
    {
      ...records[1],
      name: "Area 2",
      address: { ...records[1].address, city: "Bautzen" },
      district: "Zwickau",
    },
  ];
  assert.equal(
    sortObjects(source, { key: "name", direction: "asc" }, "de")[0].name,
    "Area 2",
  );
  assert.equal(
    sortObjects(source, { key: "city", direction: "asc" }, "de")[0].address
      .city,
    "Bautzen",
  );
  assert.equal(
    sortObjects(source, { key: "district", direction: "asc" }, "de")[0]
      .district,
    "Bautzen",
  );
});

test("preserves valid sorting in detail links and ignores unsupported sorting keys", () => {
  const params = new URLSearchParams(
    "sort=totalArea&order=desc&maxAirportKm=50",
  );
  assert.deepEqual(readSort(params), { key: "totalArea", direction: "desc" });
  const url = objectSearchUrl("area-1", params, "de", "areas");
  assert.ok(url.includes("sort=totalArea&order=desc"));
  assert.equal(
    searchParams(new URLSearchParams("sort=internalRemarks&order=desc")).has(
      "sort",
    ),
    false,
  );
});
