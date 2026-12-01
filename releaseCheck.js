const allowed = {
  android: /^https:\/\/(?:expo\.dev\/artifacts\/eas\/[\w-]+\.apk|github\.com\/fahiz7940\/Orbit-Ledger\/releases\/(?:latest\/download|download\/[\w.-]+)\/[\w.-]+\.apk)$/,
  ios: /^https:\/\/(?:testflight\.apple\.com\/join\/[a-zA-Z0-9]+|apps\.apple\.com\/(?:[a-z]{2}\/)?app\/(?:[\w%-]+\/)?id\d+)\/?$/,
};

function versionParts(version, build) {
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version) ||
      !/^\d+(\.\d+){0,2}$/.test(String(build))) return null;
  const parts = [...version.split("."), ...String(build).split(".")].map(Number);
  return parts.every(Number.isSafeInteger) ? parts : null;
}

function availableUpdate(catalog, platform, version, build) {
  const release = catalog?.[platform];
  if (!release || !allowed[platform]?.test(release.url)) return null;
  const remote = versionParts(release.version, release.build);
  const local = versionParts(version, build);
  if (!remote || !local) return null;
  for (let i = 0; i < Math.max(remote.length, local.length); i++) {
    const diff = (remote[i] ?? 0) - (local[i] ?? 0);
    if (diff !== 0) return diff > 0 ? release : null;
  }
  return null;
}

module.exports = { availableUpdate };
