import type {
  CommercialAdmissionDecision,
  CommercialEntitlementDecision,
  CommercialSubscriptionStateDecision,
} from "./types";

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

const ADMISSION_TTL_MS = 5_000;
const STATE_TTL_MS = 5_000;
const ENTITLEMENT_TTL_MS = 5_000;

const admissionCache =
  new Map<string, CacheEntry<CommercialAdmissionDecision>>();

const stateCache =
  new Map<string, CacheEntry<CommercialSubscriptionStateDecision>>();

const entitlementCache =
  new Map<string, CacheEntry<CommercialEntitlementDecision>>();

function readCache<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  now = Date.now()
): T | null {
  const entry =
    cache.get(key);

  if (!entry) {
    return null;
  }

  if (
    entry.expiresAt <= now
  ) {
    cache.delete(key);
    return null;
  }

  return entry.value;
}

function writeCache<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  value: T,
  ttlMs: number,
  now = Date.now()
): T {
  cache.set(
    key,
    {
      value,
      expiresAt:
        now + ttlMs,
    }
  );

  return value;
}

export function getCachedCommercialAdmission(
  key: string
): CommercialAdmissionDecision | null {
  return readCache(
    admissionCache,
    key
  );
}

export function setCachedCommercialAdmission(
  key: string,
  value: CommercialAdmissionDecision
): CommercialAdmissionDecision {
  return writeCache(
    admissionCache,
    key,
    value,
    ADMISSION_TTL_MS
  );
}

export function getCachedCommercialSubscriptionState(
  key: string
): CommercialSubscriptionStateDecision | null {
  return readCache(
    stateCache,
    key
  );
}

export function setCachedCommercialSubscriptionState(
  key: string,
  value: CommercialSubscriptionStateDecision
): CommercialSubscriptionStateDecision {
  return writeCache(
    stateCache,
    key,
    value,
    STATE_TTL_MS
  );
}

export function getCachedCommercialEntitlement(
  key: string
): CommercialEntitlementDecision | null {
  return readCache(
    entitlementCache,
    key
  );
}

export function setCachedCommercialEntitlement(
  key: string,
  value: CommercialEntitlementDecision
): CommercialEntitlementDecision {
  return writeCache(
    entitlementCache,
    key,
    value,
    ENTITLEMENT_TTL_MS
  );
}

export function clearCommercialEnforcementCache(): void {
  admissionCache.clear();
  stateCache.clear();
  entitlementCache.clear();
}
