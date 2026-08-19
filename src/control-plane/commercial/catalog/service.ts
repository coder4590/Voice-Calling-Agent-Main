import { db } from "../../../db/postgres/client";

import {
  findOrganizationById,
} from "../../organizations/service";

import {
  SUPPORTED_COMMERCIAL_CURRENCIES,
} from "./types";

import type {
  CommercialCatalogSnapshot,
  CommercialCatalogSnapshotAllowance,
  CommercialCatalogSnapshotEntitlement,
  CommercialCatalogSnapshotPrice,
  CommercialCurrency,
  CommercialEntitlement,
  CommercialPlan,
  CommercialPlanVersion,
  CommercialPrice,
  CommercialUsageAllowance,
} from "./types";

import {
  assertValidCommercialPlanStatusTransition,
} from "./lifecycle";

function mapPlan(
  row: any
): CommercialPlan {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    description: row.description,
    status: row.status,
    visibility: row.visibility,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCommercialUsageAllowance(
  row: any
): CommercialUsageAllowance {
  return {
    key:
      row.key,

    metric:
      row.metric,

    unit:
      row.unit,

    includedQuantity:
      Number(
        row.included_quantity
      ),

    metadata:
      row.metadata ?? {},
  };
}

function mapCommercialEntitlement(
  row: any
): CommercialEntitlement {
  return {
    key:
      row.key,

    name:
      row.name,

    description:
      row.description,

    metadata:
      row.metadata ?? {},
  };
}

function mapCommercialPrice(
  row: any
): CommercialPrice {
  return {
    id:
      row.id,

    planVersionId:
      row.plan_version_id,

    currency:
      row.currency,

    billingInterval:
      row.billing_interval,

    amountMinor:
      Number(
        row.amount_minor
      ),

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,
  };
}

function mapPlanVersion(
  row: any
): CommercialPlanVersion {
  return {
    id: row.id,
    planId: row.plan_id,
    version: Number(row.version),
    effectiveFrom: row.effective_from,
    effectiveUntil:
      row.effective_until ?? null,
    entitlementKeys:
      Array.isArray(row.entitlement_keys)
        ? row.entitlement_keys
        : [],
    allowanceKeys:
      Array.isArray(row.allowance_keys)
        ? row.allowance_keys
        : [],
    metadata:
      row.metadata ?? {},
    createdAt:
      row.created_at,
  };
}

export async function createCommercialPlan(
  input: {
    key: string;
    name: string;
    description?: string;
    visibility?:
      "public" | "private";
    metadata?:
      Record<string, unknown>;
  }
): Promise<CommercialPlan> {
  const key = input.key.trim();
  const name = input.name.trim();

  if (!key) {
    throw new Error(
      "Commercial plan key is required"
    );
  }

  if (!name) {
    throw new Error(
      "Commercial plan name is required"
    );
  }

  const result =
    await db.query(
      `
        INSERT INTO commercial_plans (
          key,
          name,
          description,
          visibility,
          metadata
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5
        )
        RETURNING *
      `,
      [
        key,
        name,
        input.description?.trim() ?? "",
        input.visibility ??
          "public",
        JSON.stringify(
          input.metadata ?? {}
        ),
      ]
    );

  return mapPlan(
    result.rows[0]
  );
}

export async function getCommercialPlan(
  planId: string
): Promise<CommercialPlan | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_plans
        WHERE id = $1
        LIMIT 1
      `,
      [planId]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapPlan(
    result.rows[0]
  );
}

export async function transitionCommercialPlanStatus(
  planId: string,
  nextStatus:
    "draft" |
    "active" |
    "archived"
): Promise<CommercialPlan> {
  const client = await db.connect();

  try {
    await client.query(
      "BEGIN"
    );

    const existing =
      await client.query(
        `
          SELECT *
          FROM commercial_plans
          WHERE id = $1
          FOR UPDATE
        `,
        [planId]
      );

    if (
      existing.rows.length === 0
    ) {
      throw new Error(
        "Commercial plan not found"
      );
    }

    const current =
      mapPlan(
        existing.rows[0]
      );

    assertValidCommercialPlanStatusTransition(
      current.status,
      nextStatus
    );

    const result =
      await client.query(
        `
          UPDATE commercial_plans
          SET
            status = $2,
            updated_at = NOW()
          WHERE id = $1
          RETURNING *
        `,
        [
          planId,
          nextStatus,
        ]
      );

    await client.query(
      "COMMIT"
    );

    return mapPlan(
      result.rows[0]
    );
  } catch (error) {
    await client.query(
      "ROLLBACK"
    );

    throw error;
  } finally {
    client.release();
  }
}

export async function createCommercialPlanVersion(
  input: {
    planId: string;

    effectiveFrom: Date;
    effectiveUntil?: Date | null;

    entitlementKeys?: string[];
    allowanceKeys?: string[];

    metadata?: Record<string, unknown>;
  }
): Promise<CommercialPlanVersion> {
  const client = await db.connect();

  try {
    await client.query(
      "BEGIN"
    );

    const planLock =
      await client.query(
        `
          SELECT id
          FROM commercial_plans
          WHERE id = $1
          FOR UPDATE
        `,
        [input.planId]
      );

    if (
      planLock.rows.length === 0
    ) {
      throw new Error(
        "Commercial plan not found"
      );
    }

    const nextResult =
      await client.query(
        `
          SELECT
            COALESCE(
              MAX(version),
              0
            ) + 1 AS next_version
          FROM commercial_plan_versions
          WHERE plan_id = $1
        `,
        [input.planId]
      );

    const version =
      Number(
        nextResult.rows[0]
          .next_version
      );

    if (
      input.effectiveUntil &&
      input.effectiveUntil <=
        input.effectiveFrom
    ) {
      throw new Error(
        "Plan version effectiveUntil must be after effectiveFrom"
      );
    }

    const overlap =
      await client.query(
        `
          SELECT 1
          FROM commercial_plan_versions
          WHERE plan_id = $1
            AND effective_from < COALESCE(
              $3,
              'infinity'::timestamptz
            )
            AND COALESCE(
              effective_until,
              'infinity'::timestamptz
            ) > $2
          LIMIT 1
        `,
        [
          input.planId,
          input.effectiveFrom,
          input.effectiveUntil ??
            null,
        ]
      );

    if (
      overlap.rows.length > 0
    ) {
      throw new Error(
        "Commercial plan version effective window overlaps an existing version"
      );
    }

    const result =
      await client.query(
        `
          INSERT INTO commercial_plan_versions (
            plan_id,
            version,
            effective_from,
            effective_until,
            metadata
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            $5
          )
          RETURNING *
        `,
        [
          input.planId,
          version,
          input.effectiveFrom,
          input.effectiveUntil ??
            null,
          JSON.stringify(
            input.metadata ?? {}
          ),
        ]
      );

    const versionRow =
      result.rows[0];

    for (
      const entitlementKey of
      input.entitlementKeys ?? []
    ) {
      await client.query(
        `
          INSERT INTO commercial_plan_entitlements (
            plan_version_id,
            entitlement_key
          )
          VALUES ($1, $2)
        `,
        [
          versionRow.id,
          entitlementKey,
        ]
      );
    }

    for (
      const allowanceKey of
      input.allowanceKeys ?? []
    ) {
      await client.query(
        `
          INSERT INTO commercial_plan_allowances (
            plan_version_id,
            allowance_key
          )
          VALUES ($1, $2)
        `,
        [
          versionRow.id,
          allowanceKey,
        ]
      );
    }

    await client.query(
      "COMMIT"
    );

    return mapPlanVersion(
      {
        ...versionRow,
        entitlement_keys:
          input.entitlementKeys ??
          [],
        allowance_keys:
          input.allowanceKeys ??
          [],
      }
    );
  } catch (error) {
    await client.query(
      "ROLLBACK"
    );
    throw error;
  } finally {
    client.release();
  }
}

export async function resolveCommercialPlanVersion(
  planId: string,
  at: Date = new Date()
): Promise<CommercialPlanVersion | null> {
  const result =
    await db.query(
      `
        SELECT
          pv.*,

          COALESCE(
            ARRAY_AGG(
              DISTINCT pe.entitlement_key
            ) FILTER (
              WHERE pe.entitlement_key IS NOT NULL
            ),
            '{}'
          ) AS entitlement_keys,

          COALESCE(
            ARRAY_AGG(
              DISTINCT pa.allowance_key
            ) FILTER (
              WHERE pa.allowance_key IS NOT NULL
            ),
            '{}'
          ) AS allowance_keys

        FROM commercial_plan_versions pv

        LEFT JOIN commercial_plan_entitlements pe
          ON pe.plan_version_id = pv.id

        LEFT JOIN commercial_plan_allowances pa
          ON pa.plan_version_id = pv.id

        INNER JOIN commercial_plans cp
          ON cp.id = pv.plan_id

        WHERE pv.plan_id = $1
          AND cp.status = 'active'
          AND pv.effective_from <= $2
          AND (
            pv.effective_until IS NULL
            OR pv.effective_until > $2
          )

        GROUP BY pv.id

        ORDER BY
          pv.version DESC

        LIMIT 1
      `,
      [
        planId,
        at,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapPlanVersion(
    result.rows[0]
  );
}


export async function createCommercialPrice(
  input: {
    planVersionId: string;

    currency: string;

    billingInterval:
      "monthly" | "yearly";

    amountMinor: number;

    metadata?: Record<string, unknown>;
  }
): Promise<CommercialPrice> {
  const currency =
    input.currency.trim().toUpperCase();

  if (
    !SUPPORTED_COMMERCIAL_CURRENCIES.includes(
      currency as CommercialCurrency
    )
  ) {
    throw new Error(
      `Unsupported commercial currency: ${currency}`
    );
  }

  if (
    !Number.isSafeInteger(
      input.amountMinor
    ) ||
    input.amountMinor < 0
  ) {
    throw new Error(
      "Price amountMinor must be a non-negative safe integer"
    );
  }

  const versionResult =
    await db.query(
      `
        SELECT id
        FROM commercial_plan_versions
        WHERE id = $1
        LIMIT 1
      `,
      [input.planVersionId]
    );

  if (
    versionResult.rows.length === 0
  ) {
    throw new Error(
      "Commercial plan version not found"
    );
  }

  const result =
    await db.query(
      `
        INSERT INTO commercial_prices (
          plan_version_id,
          currency,
          billing_interval,
          amount_minor,
          metadata
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5
        )
        RETURNING *
      `,
      [
        input.planVersionId,
        currency,
        input.billingInterval,
        input.amountMinor,
        JSON.stringify(
          input.metadata ?? {}
        ),
      ]
    );

  return mapCommercialPrice(
    result.rows[0]
  );
}

export async function getCommercialPrice(
  priceId: string
): Promise<CommercialPrice | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_prices
        WHERE id = $1
        LIMIT 1
      `,
      [priceId]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapCommercialPrice(
    result.rows[0]
  );
}

export async function listCommercialPricesForPlanVersion(
  planVersionId: string
): Promise<CommercialPrice[]> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_prices
        WHERE plan_version_id = $1
        ORDER BY
          CASE billing_interval
            WHEN 'monthly' THEN 1
            WHEN 'yearly' THEN 2
            ELSE 99
          END,
          id ASC
      `,
      [planVersionId]
    );

  return result.rows.map(
    mapCommercialPrice
  );
}


function assertValidCommercialAllowanceMetric(
  metric: CommercialUsageAllowance["metric"],
  unit: string
): void {
  const normalizedUnit =
    unit.trim();

  const expectedUnits: Record<
    CommercialUsageAllowance["metric"],
    string
  > = {
    call_duration:
      "seconds",

    input_tokens:
      "tokens",

    output_tokens:
      "tokens",

    total_tokens:
      "tokens",
  };

  const expectedUnit =
    expectedUnits[metric];

  if (
    normalizedUnit !==
    expectedUnit
  ) {
    throw new Error(
      `Invalid unit for commercial usage metric ${metric}: expected ${expectedUnit}`
    );
  }
}

export async function createCommercialEntitlement(
  input: {
    key: string;
    name: string;
    description?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<CommercialEntitlement> {
  const key =
    input.key.trim();

  const name =
    input.name.trim();

  if (!key) {
    throw new Error(
      "Commercial entitlement key is required"
    );
  }

  if (!name) {
    throw new Error(
      "Commercial entitlement name is required"
    );
  }

  const result =
    await db.query(
      `
        INSERT INTO commercial_entitlements (
          key,
          name,
          description,
          metadata
        )
        VALUES (
          $1,
          $2,
          $3,
          $4
        )
        RETURNING *
      `,
      [
        key,
        name,
        input.description?.trim() ?? "",
        JSON.stringify(
          input.metadata ?? {}
        ),
      ]
    );

  return mapCommercialEntitlement(
    result.rows[0]
  );
}

export async function getCommercialEntitlement(
  key: string
): Promise<CommercialEntitlement | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_entitlements
        WHERE key = $1
        LIMIT 1
      `,
      [key.trim()]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapCommercialEntitlement(
    result.rows[0]
  );
}

export async function listCommercialEntitlements(
): Promise<CommercialEntitlement[]> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_entitlements
        ORDER BY key ASC
      `
    );

  return result.rows.map(
    mapCommercialEntitlement
  );
}

export async function assignCommercialEntitlementToPlanVersion(
  input: {
    planVersionId: string;
    entitlementKey: string;
  }
): Promise<void> {
  const entitlementKey =
    input.entitlementKey.trim();

  if (!entitlementKey) {
    throw new Error(
      "Commercial entitlement key is required"
    );
  }

  const result =
    await db.query(
      `
        INSERT INTO commercial_plan_entitlements (
          plan_version_id,
          entitlement_key
        )
        SELECT
          $1,
          ce.key
        FROM commercial_entitlements ce
        WHERE ce.key = $2
        ON CONFLICT (
          plan_version_id,
          entitlement_key
        )
        DO NOTHING
        RETURNING
          plan_version_id,
          entitlement_key
      `,
      [
        input.planVersionId,
        entitlementKey,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    const entitlement =
      await getCommercialEntitlement(
        entitlementKey
      );

    if (!entitlement) {
      throw new Error(
        `Commercial entitlement not found: ${entitlementKey}`
      );
    }

    const version =
      await db.query(
        `
          SELECT id
          FROM commercial_plan_versions
          WHERE id = $1
          LIMIT 1
        `,
        [input.planVersionId]
      );

    if (
      version.rows.length === 0
    ) {
      throw new Error(
        "Commercial plan version not found"
      );
    }
  }
}

export async function listCommercialEntitlementsForPlanVersion(
  planVersionId: string
): Promise<CommercialEntitlement[]> {
  const result =
    await db.query(
      `
        SELECT ce.*
        FROM commercial_entitlements ce
        INNER JOIN commercial_plan_entitlements cpe
          ON cpe.entitlement_key = ce.key
        WHERE cpe.plan_version_id = $1
        ORDER BY ce.key ASC
      `,
      [planVersionId]
    );

  return result.rows.map(
    mapCommercialEntitlement
  );
}


export async function createCommercialUsageAllowance(
  input: {
    key: string;
    metric:
      CommercialUsageAllowance["metric"];
    unit: string;
    includedQuantity: number;
    metadata?: Record<string, unknown>;
  }
): Promise<CommercialUsageAllowance> {
  const key =
    input.key.trim();

  const unit =
    input.unit.trim();

  if (!key) {
    throw new Error(
      "Commercial usage allowance key is required"
    );
  }

  if (
    !Number.isFinite(
      input.includedQuantity
    ) ||
    input.includedQuantity < 0
  ) {
    throw new Error(
      "Commercial usage allowance includedQuantity must be a non-negative finite number"
    );
  }

  assertValidCommercialAllowanceMetric(
    input.metric,
    unit
  );

  const result =
    await db.query(
      `
        INSERT INTO commercial_usage_allowances (
          key,
          metric,
          unit,
          included_quantity,
          metadata
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5
        )
        RETURNING *
      `,
      [
        key,
        input.metric,
        unit,
        input.includedQuantity,
        JSON.stringify(
          input.metadata ?? {}
        ),
      ]
    );

  return mapCommercialUsageAllowance(
    result.rows[0]
  );
}

export async function getCommercialUsageAllowance(
  key: string
): Promise<CommercialUsageAllowance | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_usage_allowances
        WHERE key = $1
        LIMIT 1
      `,
      [key.trim()]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapCommercialUsageAllowance(
    result.rows[0]
  );
}

export async function listCommercialUsageAllowances(
): Promise<CommercialUsageAllowance[]> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_usage_allowances
        ORDER BY key ASC
      `
    );

  return result.rows.map(
    mapCommercialUsageAllowance
  );
}

export async function assignCommercialUsageAllowanceToPlanVersion(
  input: {
    planVersionId: string;
    allowanceKey: string;
  }
): Promise<void> {
  const allowanceKey =
    input.allowanceKey.trim();

  if (!allowanceKey) {
    throw new Error(
      "Commercial usage allowance key is required"
    );
  }

  const result =
    await db.query(
      `
        INSERT INTO commercial_plan_allowances (
          plan_version_id,
          allowance_key
        )
        SELECT
          $1,
          cua.key
        FROM commercial_usage_allowances cua
        WHERE cua.key = $2
        ON CONFLICT (
          plan_version_id,
          allowance_key
        )
        DO NOTHING
        RETURNING
          plan_version_id,
          allowance_key
      `,
      [
        input.planVersionId,
        allowanceKey,
      ]
    );

  if (
    result.rows.length > 0
  ) {
    return;
  }

  const allowance =
    await getCommercialUsageAllowance(
      allowanceKey
    );

  if (!allowance) {
    throw new Error(
      `Commercial usage allowance not found: ${allowanceKey}`
    );
  }

  const version =
    await db.query(
      `
        SELECT id
        FROM commercial_plan_versions
        WHERE id = $1
        LIMIT 1
      `,
      [input.planVersionId]
    );

  if (
    version.rows.length === 0
  ) {
    throw new Error(
      "Commercial plan version not found"
    );
  }
}

export async function listCommercialUsageAllowancesForPlanVersion(
  planVersionId: string
): Promise<CommercialUsageAllowance[]> {
  const result =
    await db.query(
      `
        SELECT cua.*
        FROM commercial_usage_allowances cua
        INNER JOIN commercial_plan_allowances cpa
          ON cpa.allowance_key = cua.key
        WHERE cpa.plan_version_id = $1
        ORDER BY cua.key ASC
      `,
      [planVersionId]
    );

  return result.rows.map(
    mapCommercialUsageAllowance
  );
}


export async function resolvePublicCommercialPlanForOrganization(
  organizationId: string,
  planKey: string,
  at: Date = new Date()
): Promise<{
  plan: CommercialPlan;
  version: CommercialPlanVersion;
} | null> {
  const organization =
    await findOrganizationById(
      organizationId
    );

  if (!organization) {
    return null;
  }

  if (
    organization.status !==
    "active"
  ) {
    return null;
  }

  const normalizedKey =
    planKey.trim();

  if (!normalizedKey) {
    return null;
  }

  const result =
    await db.query(
      `
        SELECT
          cp.id AS plan_id,
          cp.key AS plan_key,
          cp.name AS plan_name,
          cp.description AS plan_description,
          cp.status AS plan_status,
          cp.visibility AS plan_visibility,
          cp.metadata AS plan_metadata,
          cp.created_at AS plan_created_at,
          cp.updated_at AS plan_updated_at,

          pv.id AS version_id,
          pv.plan_id AS version_plan_id,
          pv.version AS version_number,
          pv.effective_from AS version_effective_from,
          pv.effective_until AS version_effective_until,
          pv.metadata AS version_metadata,
          pv.created_at AS version_created_at,

          COALESCE(
            ARRAY_AGG(
              DISTINCT pe.entitlement_key
            ) FILTER (
              WHERE pe.entitlement_key IS NOT NULL
            ),
            '{}'
          ) AS entitlement_keys,

          COALESCE(
            ARRAY_AGG(
              DISTINCT pa.allowance_key
            ) FILTER (
              WHERE pa.allowance_key IS NOT NULL
            ),
            '{}'
          ) AS allowance_keys

        FROM commercial_plans cp

        INNER JOIN commercial_plan_versions pv
          ON pv.plan_id = cp.id

        LEFT JOIN commercial_plan_entitlements pe
          ON pe.plan_version_id = pv.id

        LEFT JOIN commercial_plan_allowances pa
          ON pa.plan_version_id = pv.id

        WHERE cp.key = $1
          AND cp.status = 'active'
          AND cp.visibility = 'public'
          AND pv.effective_from <= $2
          AND (
            pv.effective_until IS NULL
            OR pv.effective_until > $2
          )

        GROUP BY
          cp.id,
          pv.id

        ORDER BY
          pv.version DESC

        LIMIT 1
      `,
      [
        normalizedKey,
        at,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  const row =
    result.rows[0];

  return {
    plan: {
      id:
        row.plan_id,
      key:
        row.plan_key,
      name:
        row.plan_name,
      description:
        row.plan_description,
      status:
        row.plan_status,
      visibility:
        row.plan_visibility,
      metadata:
        row.plan_metadata ?? {},
      createdAt:
        row.plan_created_at,
      updatedAt:
        row.plan_updated_at,
    },

    version: {
      id:
        row.version_id,
      planId:
        row.version_plan_id,
      version:
        Number(row.version_number),
      effectiveFrom:
        row.version_effective_from,
      effectiveUntil:
        row.version_effective_until ?? null,
      entitlementKeys:
        Array.isArray(
          row.entitlement_keys
        )
          ? row.entitlement_keys
          : [],
      allowanceKeys:
        Array.isArray(
          row.allowance_keys
        )
          ? row.allowance_keys
          : [],
      metadata:
        row.version_metadata ?? {},
      createdAt:
        row.version_created_at,
    },
  };
}


export async function buildCommercialCatalogSnapshot(
  planVersionId: string
): Promise<CommercialCatalogSnapshot | null> {
  const capturedAt =
    new Date();

  const versionResult =
    await db.query(
      `
        SELECT
          cp.id AS plan_id,
          cp.key AS plan_key,
          cp.name AS plan_name,
          cp.description AS plan_description,
          cp.status AS plan_status,
          cp.visibility AS plan_visibility,
          cp.metadata AS plan_metadata,
          cp.created_at AS plan_created_at,
          cp.updated_at AS plan_updated_at,

          pv.id AS version_id,
          pv.plan_id AS version_plan_id,
          pv.version AS version_number,
          pv.effective_from AS version_effective_from,
          pv.effective_until AS version_effective_until,
          pv.metadata AS version_metadata,
          pv.created_at AS version_created_at

        FROM commercial_plan_versions pv

        INNER JOIN commercial_plans cp
          ON cp.id = pv.plan_id

        WHERE pv.id = $1
        LIMIT 1
      `,
      [planVersionId]
    );

  if (
    versionResult.rows.length === 0
  ) {
    return null;
  }

  const row =
    versionResult.rows[0];

  const plan: CommercialPlan = {
    id:
      row.plan_id,
    key:
      row.plan_key,
    name:
      row.plan_name,
    description:
      row.plan_description,
    status:
      row.plan_status,
    visibility:
      row.plan_visibility,
    metadata:
      structuredClone(
        row.plan_metadata ?? {}
      ),
    createdAt:
      row.plan_created_at,
    updatedAt:
      row.plan_updated_at,
  };

  const planVersion:
    CommercialPlanVersion = {
    id:
      row.version_id,
    planId:
      row.version_plan_id,
    version:
      Number(
        row.version_number
      ),
    effectiveFrom:
      row.version_effective_from,
    effectiveUntil:
      row.version_effective_until ??
      null,
    entitlementKeys: [],
    allowanceKeys: [],
    metadata:
      structuredClone(
        row.version_metadata ?? {}
      ),
    createdAt:
      row.version_created_at,
  };

  const priceResult =
    await db.query(
      `
        SELECT
          id,
          plan_version_id,
          currency,
          billing_interval,
          amount_minor,
          metadata,
          created_at
        FROM commercial_prices
        WHERE plan_version_id = $1
        ORDER BY
          CASE billing_interval
            WHEN 'monthly' THEN 1
            WHEN 'yearly' THEN 2
            ELSE 99
          END,
          id ASC
      `,
      [planVersionId]
    );

  const entitlementResult =
    await db.query(
      `
        SELECT
          ce.key,
          ce.name,
          ce.description,
          ce.metadata
        FROM commercial_entitlements ce
        INNER JOIN commercial_plan_entitlements cpe
          ON cpe.entitlement_key = ce.key
        WHERE cpe.plan_version_id = $1
        ORDER BY ce.key ASC
      `,
      [planVersionId]
    );

  const allowanceResult =
    await db.query(
      `
        SELECT
          cua.key,
          cua.metric,
          cua.unit,
          cua.included_quantity,
          cua.metadata
        FROM commercial_usage_allowances cua
        INNER JOIN commercial_plan_allowances cpa
          ON cpa.allowance_key = cua.key
        WHERE cpa.plan_version_id = $1
        ORDER BY cua.key ASC
      `,
      [planVersionId]
    );

  const prices:
    CommercialCatalogSnapshotPrice[] =
    priceResult.rows.map(
      (price) => ({
        id:
          price.id,
        currency:
          price.currency,
        billingInterval:
          price.billing_interval,
        amountMinor:
          Number(
            price.amount_minor
          ),
        metadata:
          structuredClone(
            price.metadata ?? {}
          ),
      })
    );

  const entitlements:
    CommercialCatalogSnapshotEntitlement[] =
    entitlementResult.rows.map(
      (entitlement) => ({
        key:
          entitlement.key,
        name:
          entitlement.name,
        description:
          entitlement.description,
        metadata:
          structuredClone(
            entitlement.metadata ?? {}
          ),
      })
    );

  const allowances:
    CommercialCatalogSnapshotAllowance[] =
    allowanceResult.rows.map(
      (allowance) => ({
        key:
          allowance.key,
        metric:
          allowance.metric,
        unit:
          allowance.unit,
        includedQuantity:
          Number(
            allowance.included_quantity
          ),
        metadata:
          structuredClone(
            allowance.metadata ?? {}
          ),
      })
    );

  planVersion.entitlementKeys =
    entitlements.map(
      (item) =>
        item.key
    );

  planVersion.allowanceKeys =
    allowances.map(
      (item) =>
        item.key
    );

  return {
    plan,
    planVersion,
    prices,
    entitlements,
    allowances,
    capturedAt,
    snapshotVersion: 1,
  };
}
