import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { assessPoint, assessRoute, distanceMetres, earthRadiusMetres } from "../web/app/pilot/coverage.mjs";

const zone = JSON.parse(readFileSync(new URL("../web/app/pilot/zone.json", import.meta.url)));
const offsetNorth = (metres, accuracy = 3) => ({
  latitude: zone.center.latitude + metres / earthRadiusMetres * 180 / Math.PI,
  longitude: zone.center.longitude,
  accuracy,
});

test("the four supplied town centres are inside the proposed circle", () => {
  assert.equal(zone.status, "proposed");
  for (const town of zone.localities) {
    assert(distanceMetres(zone.center, town) < zone.radiusMetres);
    assert.equal(assessPoint(zone, { ...town, accuracy: 10 }, town.id), "within_geometry");
  }
});
test("the boundary is inclusive geometrically and rejects uncertain device fixes", () => {
  assert(Math.abs(distanceMetres(zone.center, offsetNorth(15000)) - 15000) < 1e-6);
  assert.equal(assessPoint(zone, offsetNorth(15000), "samrala"), "uncertain_boundary");
  assert.equal(assessPoint(zone, offsetNorth(15001), "samrala"), "outside_circle");
  assert.equal(assessPoint(zone, offsetNorth(14997, 3), "samrala"), "within_geometry");
});
test("a point in the circle needs a known address locality and a reliable fix", () => {
  assert.equal(assessPoint(zone, offsetNorth(0), "unknown"), "unapproved_locality");
  assert.equal(assessPoint(zone, offsetNorth(0, 101), "samrala"), "insufficient_accuracy");
  assert.equal(assessPoint(zone, null, "samrala"), "insufficient_accuracy");
  assert.equal(distanceMetres(zone.center, { latitude: 95, longitude: 76 }), null);
});
test("a driving request checks both ends independently", () => {
  assert.deepEqual(assessRoute(zone,
    { point: offsetNorth(2), verifiedLocalityId: "doraha" },
    { point: offsetNorth(15100), verifiedLocalityId: "khanna" }),
    ["within_geometry", "outside_circle"]);
});
