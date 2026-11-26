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
