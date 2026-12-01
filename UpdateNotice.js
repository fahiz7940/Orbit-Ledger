import React, { useEffect, useState } from "react";
import { AppState, Linking, Platform, Text, View } from "react-native";
import { applicationId, nativeApplicationVersion, nativeBuildVersion } from "expo-application";
import { availableUpdate } from "./releaseCheck";
import { Action, s } from "./ui";

const catalogUrl = "https://raw.githubusercontent.com/fahiz7940/Orbit-Ledger/main/releases.json";

export default function UpdateNotice() {
  const [release, setRelease] = useState(null);
  const [linkError, setLinkError] = useState(false);
  useEffect(() => {
    if (applicationId !== "com.mfahiz.orbitdebtledger") return;
    let request;
    let lastCheck = 0;
    async function check() {
      if (Date.now() - lastCheck < 60000) return;
      lastCheck = Date.now();
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(catalogUrl, { signal: controller.signal });
        if (!response.ok) return;
        const result = availableUpdate(await response.json(), Platform.OS, nativeApplicationVersion, nativeBuildVersion);
        if (!controller.signal.aborted) setRelease(result);
      } catch {
        // An offline release check must never interrupt ledger access.
      } finally {
        clearTimeout(timeout);
      }
    }
    check();
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") check(); });
    return () => { sub.remove(); request?.abort(); };
  }, []);
  if (!release) return null;
  return <View style={s.panel}>
    <Text style={s.subtitle}>Orbit Ledger update available</Text>
    <Text style={s.hint}>Install version {release.version} (build {release.build}).</Text>
    <Action title="Get update" onPress={async () => {
      try { setLinkError(false); await Linking.openURL(release.url); }
      catch { setLinkError(true); }
    }} />
    {linkError && <Text selectable style={s.error}>Open this link in your browser: {release.url}</Text>}
  </View>;
}
