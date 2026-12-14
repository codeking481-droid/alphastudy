import { useCallback, useEffect, useRef, useState } from "react";
import { probeHealthWithRetries } from "@/lib/appUpdate";

/**
 * Shared server-reachability state for Login/Register.
 * status: "checking" | "online" | "offline" — "offline" only after
 * 3 probes with backoff all fail (never on a single slow request),
 * and retry() re-probes on demand.
 */
export function useServerHealth() {
  const [status, setStatus] = useState("checking");
  const cancelledRef = useRef(/** @type {boolean} */ (false));

  const probe = useCallback(async () => {
    setStatus("checking");
    const online = await probeHealthWithRetries({
      isCancelled: () => cancelledRef.current,
    });
    if (!cancelledRef.current) setStatus(online ? "online" : "offline");
  }, []);

  useEffect(() => {
    cancelledRef.current = false;
    probe();
    return () => { cancelledRef.current = true; };
  }, [probe]);

  return { status, retry: probe };
}
