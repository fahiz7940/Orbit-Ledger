const test = require("node:test");
const assert = require("node:assert/strict");
const { availableUpdate } = require("./releaseCheck");
const android = { version: "1.10.0", build: "12", url: "https://expo.dev/artifacts/eas/example.apk" };
const catalog = { android, ios: null };
test("update notices compare native versions and build numbers numerically", () => {
  assert.equal(availableUpdate(catalog, "android", "1.9.0", "11"), android);
  assert.equal(availableUpdate(catalog, "android", "1.10.0", "10"), android);
  assert.equal(availableUpdate(catalog, "android", "1.10.0", "12"), null);
  assert.equal(availableUpdate(catalog, "android", "2.0.0", "1"), null);
});
test("unreleased platforms and unusable release links stay silent", () => {
  assert.equal(availableUpdate(catalog, "ios", "1.0.0", "1"), null);
  assert.equal(availableUpdate({ android: { ...android, url: "https://example.com/file.apk" } }, "android", "1.0.0", "1"), null);
  assert.equal(availableUpdate(catalog, "android", null, null), null);
  const ios = { version: "1.0.0", build: "2.10", url: "https://testflight.apple.com/join/abcdef" };
  assert.equal(availableUpdate({ ios }, "ios", "1.0.0", "2.9"), ios);
});
