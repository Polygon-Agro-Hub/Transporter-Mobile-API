/**
 * App Version Middleware & Semver Helpers
 *
 * Extracts `X-App-Version` and `X-App-Platform` headers sent by the mobile app
 * without affecting any existing routes or functions.
 *
 * Usage in any endpoint:
 *   if (req.isAppVersionAtLeast("1.1.10")) {
 *     // New 1.1.10+ behavior
 *   } else {
 *     // Legacy (< 1.1.10 or missing header) behavior
 *   }
 */

function normalizeVersion(value) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const match = String(value)
    .trim()
    .replace(/^v/i, "")
    .match(/^\d+(\.\d+)*/);
  return match ? match[0] : null;
}

function compareVersions(a, b) {
  const left = (normalizeVersion(a) ?? "0").split(".").map(Number);
  const right = (normalizeVersion(b) ?? "0").split(".").map(Number);
  const length = Math.max(left.length, right.length);

  for (let i = 0; i < length; i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

/**
 * Returns true if `clientVersion` is greater than or equal to `targetVersion`.
 * Returns false when `clientVersion` is missing (legacy app builds < 1.1.10).
 */
function isVersionAtLeast(clientVersion, targetVersion) {
  const normalizedClient = normalizeVersion(clientVersion);
  const normalizedTarget = normalizeVersion(targetVersion);
  if (!normalizedClient || !normalizedTarget) return false;
  return compareVersions(normalizedClient, normalizedTarget) >= 0;
}

const appVersionMiddleware = (req, _res, next) => {
  const rawVersion = req.headers["x-app-version"];
  const rawPlatform = req.headers["x-app-platform"];

  req.appVersion = normalizeVersion(rawVersion);
  req.appPlatform =
    typeof rawPlatform === "string" && rawPlatform.trim()
      ? rawPlatform.trim().toLowerCase()
      : null;

  req.isAppVersionAtLeast = (targetVersion) =>
    isVersionAtLeast(req.appVersion, targetVersion);

  next();
};

module.exports = {
  appVersionMiddleware,
  isVersionAtLeast,
  compareVersions,
  normalizeVersion,
};
