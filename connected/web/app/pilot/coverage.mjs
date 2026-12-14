export const earthRadiusMetres = 6371008.8;
const radians = (degrees) => (degrees * Math.PI) / 180;
const valid = (point) =>
  point &&
  Number.isFinite(point.latitude) &&
  Math.abs(point.latitude) <= 90 &&
  Number.isFinite(point.longitude) &&
  Math.abs(point.longitude) <= 180;

export function distanceMetres(from, to) {
  if (!valid(from) || !valid(to)) return null;
  const halfLat = Math.sin(radians(to.latitude - from.latitude) / 2);
  const halfLon = Math.sin(radians(to.longitude - from.longitude) / 2);
  const square =
    halfLat ** 2 +
    Math.cos(radians(from.latitude)) *
      Math.cos(radians(to.latitude)) *
      halfLon ** 2;
  return (
    2 *
    earthRadiusMetres *
    Math.asin(Math.sqrt(Math.max(0, Math.min(1, square))))
  );
}

// A locality ID must come from a trusted address lookup or review. A customer
// selecting a locality cannot establish that their address belongs to it.
export function assessPoint(zone, point, verifiedLocalityId) {
  const distance = distanceMetres(zone.center, point);
  if (
    distance === null ||
    !Number.isFinite(point.accuracy) ||
    point.accuracy <= 0 ||
    point.accuracy > 100
  )
    return "insufficient_accuracy";
  if (distance > zone.radiusMetres + 1e-6) return "outside_circle";
  if (!zone.localities.some((locality) => locality.id === verifiedLocalityId)) {
    return "unapproved_locality";
  }
  // Fail closed when the uncertainty interval crosses the boundary.
  if (distance + point.accuracy > zone.radiusMetres + 1e-6)
    return "uncertain_boundary";
  return "within_geometry";
}

export function assessRoute(zone, pickup, destination) {
  return [pickup, destination].map(({ point, verifiedLocalityId }) =>
    assessPoint(zone, point, verifiedLocalityId),
  );
}
