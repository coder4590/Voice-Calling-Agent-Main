import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import {
  createCommercialPlan,
  createCommercialPlanVersion,
  createCommercialPrice,
  createCommercialUsageAllowance,
  transitionCommercialPlanStatus,
  assignCommercialUsageAllowanceToPlanVersion,
} from "../../../src/control-plane/commercial/catalog/service";

import {
  createCommercialSubscription,
  getCommercialSubscription,
} from "../../../src/control-plane/commercial/subscriptions/service";

import {
  evaluateCommercialSubscriptionUsage,
} from "../../../src/control-plane/commercial/usage/service";

describe(
  "Commercial usage evaluator",
  () => {
    let organizationId: string;
    let planId: string;
    let subscriptionId: string;
    let planVersionId: string;

    const from =
      new Date(
        "2027-01-15T00:00:00.000Z"
      );

    const to =
      new Date(
        "2027-02-15T00:00:00.000Z"
      );

    beforeAll(async () => {
      await runPostgresMigrations();

      const organization =
        await db.query(
          `
            INSERT INTO organizations (
              name,
              slug,
              industry
            )
            VALUES (
              $1,
              $2,
              $3
            )
            RETURNING id
          `,
          [
            "Commercial Usage Evaluation",
            `commercial-usage-eval-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      organizationId =
        organization.rows[0].id;

      const plan =
        await createCommercialPlan({
          key:
            `commercial-usage-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Usage Plan",
          visibility:
            "public",
        });

      planId =
        plan.id;

      const version =
        await createCommercialPlanVersion({
          planId,
          effectiveFrom: from,
          effectiveUntil:
            null,
        });

      planVersionId =
        version.id;

      await createCommercialPrice({
        planVersionId,
        currency:
          "PKR",
        billingInterval:
          "monthly",
        amountMinor:
          499900,
      });

      const allowance =
        await createCommercialUsageAllowance({
          key:
            `commercial-usage.minutes-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          metric:
            "call_duration",
          unit:
            "seconds",
          includedQuantity:
            600,
        });

      await assignCommercialUsageAllowanceToPlanVersion({
        planVersionId,
        allowanceKey:
          allowance.key,
      });

      await transitionCommercialPlanStatus(
        planId,
        "active"
      );

      const subscription =
        await createCommercialSubscription({
          organizationId,
          planId,
          billingInterval:
            "monthly",
          startedAt:
            from,
        });

      subscriptionId =
        subscription.id;

      await db.query(
        `
          INSERT INTO usage_events (
            organization_id,
            metric,
            unit,
            quantity,
            measurement_quality,
            source,
            recorded_at
          )
          VALUES
            (
              $1,
              'call_duration',
              'seconds',
              420,
              'measured',
              'test',
              '2027-01-20T10:00:00.000Z'
            ),
            (
              $1,
              'call_duration',
              'seconds',
              300,
              'measured',
              'test',
              '2027-02-10T10:00:00.000Z'
            ),
            (
              $1,
              'input_tokens',
              'tokens',
              500,
              'estimated',
              'test',
              '2027-01-25T10:00:00.000Z'
            )
        `,
        [organizationId]
      );
    });

    afterAll(async () => {
      if (organizationId) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id = $1
          `,
          [organizationId]
        );
      }

      if (planId) {
        await db.query(
          `
            DELETE FROM commercial_prices
            WHERE plan_version_id IN (
              SELECT id
              FROM commercial_plan_versions
              WHERE plan_id = $1
            )
          `,
          [planId]
        );

        await db.query(
          `
            DELETE FROM commercial_plan_allowances
            WHERE plan_version_id IN (
              SELECT id
              FROM commercial_plan_versions
              WHERE plan_id = $1
            )
          `,
          [planId]
        );

        await db.query(
          `
            DELETE FROM commercial_plan_versions
            WHERE plan_id = $1
          `,
          [planId]
        );

        await db.query(
          `
            DELETE FROM commercial_plans
            WHERE id = $1
          `,
          [planId]
        );
      }
    });

    it(
      "uses the subscription period as a half-open usage window",
      async () => {
        const boundaryOrganization =
          await db.query(
            `
              INSERT INTO organizations (
                name,
                slug,
                industry
              )
              VALUES (
                $1,
                $2,
                $3
              )
              RETURNING id
            `,
            [
              "Commercial Usage Boundary",
              `commercial-usage-boundary-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
              "voice-ai",
            ]
          );

        const boundaryOrganizationId =
          boundaryOrganization.rows[0].id;

        let boundaryPlan:
          Awaited<
            ReturnType<
              typeof createCommercialPlan
            >
          > | null = null;

        let boundaryVersion:
          Awaited<
            ReturnType<
              typeof createCommercialPlanVersion
            >
          > | null = null;

        let boundaryAllowance:
          Awaited<
            ReturnType<
              typeof createCommercialUsageAllowance
            >
          > | null = null;

        try {
          boundaryPlan =
            await createCommercialPlan({
              key:
                `commercial-usage-boundary-plan-${Date.now()}-${Math.random()
                  .toString(36)
                  .slice(2, 8)}`,
              name:
                "Commercial Usage Boundary Plan",
              visibility:
                "public",
            });

          boundaryVersion =
            await createCommercialPlanVersion({
              planId:
                boundaryPlan.id,
              effectiveFrom:
                from,
              effectiveUntil:
                null,
            });

          await createCommercialPrice({
            planVersionId:
              boundaryVersion.id,
            currency:
              "PKR",
            billingInterval:
              "monthly",
            amountMinor:
              499900,
          });

          boundaryAllowance =
            await createCommercialUsageAllowance({
              key:
                `commercial-usage-boundary.allowance-${Date.now()}-${Math.random()
                  .toString(36)
                  .slice(2, 8)}`,
              metric:
                "call_duration",
              unit:
                "seconds",
              includedQuantity:
                1000,
            });

          await assignCommercialUsageAllowanceToPlanVersion({
            planVersionId:
              boundaryVersion.id,
            allowanceKey:
              boundaryAllowance.key,
          });

          await transitionCommercialPlanStatus(
            boundaryPlan.id,
            "active"
          );

          const boundarySubscription =
            await createCommercialSubscription({
              organizationId:
                boundaryOrganizationId,
              planId:
                boundaryPlan.id,
              billingInterval:
                "monthly",
              startedAt:
                from,
            });

          await db.query(
            `
              INSERT INTO usage_events (
                organization_id,
                metric,
                unit,
                quantity,
                measurement_quality,
                source,
                recorded_at
              )
              VALUES
                (
                  $1,
                  'call_duration',
                  'seconds',
                  10,
                  'measured',
                  'boundary-before',
                  '2027-01-14T23:59:59.999Z'
                ),
                (
                  $1,
                  'call_duration',
                  'seconds',
                  20,
                  'measured',
                  'boundary-start',
                  '2027-01-15T00:00:00.000Z'
                ),
                (
                  $1,
                  'call_duration',
                  'seconds',
                  30,
                  'measured',
                  'boundary-inside',
                  '2027-02-14T23:59:59.999Z'
                ),
                (
                  $1,
                  'call_duration',
                  'seconds',
                  40,
                  'measured',
                  'boundary-end',
                  '2027-02-15T00:00:00.000Z'
                ),
                (
                  $1,
                  'call_duration',
                  'seconds',
                  50,
                  'measured',
                  'boundary-after',
                  '2027-02-15T00:00:00.001Z'
                )
            `,
            [boundaryOrganizationId]
          );

          const evaluations =
            await evaluateCommercialSubscriptionUsage(
              boundarySubscription
            );

          expect(
            evaluations[0].consumedQuantity
          ).toBe(50);
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id = $1
            `,
            [boundaryOrganizationId]
          );

          if (boundaryVersion) {
            await db.query(
              `
                DELETE FROM commercial_prices
                WHERE plan_version_id = $1
              `,
              [boundaryVersion.id]
            );

            await db.query(
              `
                DELETE FROM commercial_plan_allowances
                WHERE plan_version_id = $1
              `,
              [boundaryVersion.id]
            );

            await db.query(
              `
                DELETE FROM commercial_plan_versions
                WHERE id = $1
              `,
              [boundaryVersion.id]
            );
          }

          if (boundaryPlan) {
            await db.query(
              `
                DELETE FROM commercial_plans
                WHERE id = $1
              `,
              [boundaryPlan.id]
            );
          }

          if (boundaryAllowance) {
            await db.query(
              `
                DELETE FROM commercial_usage_allowances
                WHERE key = $1
              `,
              [boundaryAllowance.key]
            );
          }
        }
      }
    );

    it(
      "does not include another organization's usage",
      async () => {
        const foreignOrganization =
          await db.query(
            `
              INSERT INTO organizations (
                name,
                slug,
                industry
              )
              VALUES (
                $1,
                $2,
                $3
              )
              RETURNING id
            `,
            [
              "Commercial Usage Foreign",
              `commercial-usage-foreign-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
              "voice-ai",
            ]
          );

        const foreignOrganizationId =
          foreignOrganization.rows[0].id;

        try {
          await db.query(
            `
              INSERT INTO usage_events (
                organization_id,
                metric,
                unit,
                quantity,
                measurement_quality,
                source,
                recorded_at
              )
              VALUES (
                $1,
                'call_duration',
                'seconds',
                5000,
                'measured',
                'foreign-test',
                '2027-01-20T10:00:00.000Z'
              )
            `,
            [foreignOrganizationId]
          );

          const subscription =
            await getCommercialSubscription(
              organizationId,
              subscriptionId
            );

          if (!subscription) {
            throw new Error(
              "Subscription was not created"
            );
          }

          const evaluations =
            await evaluateCommercialSubscriptionUsage(
              subscription,
              from,
              to
            );

          expect(
            evaluations[0].consumedQuantity
          ).toBe(720);
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id = $1
            `,
            [foreignOrganizationId]
          );
        }
      }
    );

    it(
      "returns no evaluations when the subscription has no allowances",
      async () => {
        const subscription =
          await getCommercialSubscription(
            organizationId,
            subscriptionId
          );

        expect(
          subscription
        ).not.toBeNull();

        if (!subscription) {
          throw new Error(
            "Subscription was not created"
          );
        }

        const emptySubscription = {
          ...subscription,
          catalogSnapshot: {
            ...subscription.catalogSnapshot,
            allowances: [],
          },
        };

        const evaluations =
          await evaluateCommercialSubscriptionUsage(
            emptySubscription,
            from,
            to
          );

        expect(
          evaluations
        ).toEqual([]);
      }
    );

    it(
      "marks a zero allowance as exhausted when no usage exists",
      async () => {
        const subscription =
          await getCommercialSubscription(
            organizationId,
            subscriptionId
          );

        expect(
          subscription
        ).not.toBeNull();

        if (!subscription) {
          throw new Error(
            "Subscription was not created"
          );
        }

        const zeroAllowanceSubscription = {
          ...subscription,
          catalogSnapshot: {
            ...subscription.catalogSnapshot,
            allowances: [
              {
                key:
                  "zero-output-token-allowance",
                metric:
                  "output_tokens" as const,
                unit:
                  "tokens",
                includedQuantity:
                  0,
                metadata: {},
              },
            ],
          },
        };

        const evaluations =
          await evaluateCommercialSubscriptionUsage(
            zeroAllowanceSubscription,
            from,
            to
          );

        expect(
          evaluations
        ).toHaveLength(1);

        expect(
          evaluations[0]
        ).toMatchObject({
          allowanceKey:
            "zero-output-token-allowance",
          metric:
            "output_tokens",
          unit:
            "tokens",
          includedQuantity:
            0,
          consumedQuantity:
            0,
          remainingQuantity:
            0,
          exhausted:
            true,
        });
      }
    );

    it(
      "includes estimated usage in commercial allowance consumption",
      async () => {
        const subscription =
          await getCommercialSubscription(
            organizationId,
            subscriptionId
          );

        expect(
          subscription
        ).not.toBeNull();

        if (!subscription) {
          throw new Error(
            "Subscription was not created"
          );
        }

        const estimatedOnlyOrganization =
          await db.query(
            `
              INSERT INTO organizations (
                name,
                slug,
                industry
              )
              VALUES (
                $1,
                $2,
                $3
              )
              RETURNING id
            `,
            [
              "Commercial Estimated Usage",
              `commercial-estimated-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
              "voice-ai",
            ]
          );

        const estimatedOrganizationId =
          estimatedOnlyOrganization.rows[0].id;

        try {
          await db.query(
            `
              INSERT INTO usage_events (
                organization_id,
                metric,
                unit,
                quantity,
                measurement_quality,
                source,
                recorded_at
              )
              VALUES (
                $1,
                'call_duration',
                'seconds',
                250,
                'estimated',
                'estimated-test',
                '2027-01-20T10:00:00.000Z'
              )
            `,
            [estimatedOrganizationId]
          );

          const estimatedSubscription =
            {
              ...subscription,
              organizationId:
                estimatedOrganizationId,
            };

          const evaluations =
            await evaluateCommercialSubscriptionUsage(
              estimatedSubscription,
              from,
              to
            );

          expect(
            evaluations
          ).toHaveLength(1);

          expect(
            evaluations[0].consumedQuantity
          ).toBe(250);

          expect(
            evaluations[0].remainingQuantity
          ).toBe(350);

          expect(
            evaluations[0].exhausted
          ).toBe(false);
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id = $1
            `,
            [estimatedOrganizationId]
          );
        }
      }
    );

    it(
      "evaluates the existing allowance calculation",
      async () => {
        const subscription =
          await getCommercialSubscription(
            organizationId,
            subscriptionId
          );

        expect(
          subscription
        ).not.toBeNull();

        if (!subscription) {
          throw new Error(
            "Subscription was not created"
          );
        }

        const evaluations =
          await evaluateCommercialSubscriptionUsage(
            subscription,
            from,
            to
          );

        expect(
          evaluations
        ).toHaveLength(1);

        expect(
          evaluations[0].allowanceKey
        ).toBe(
          subscription.catalogSnapshot
            .allowances[0].key
        );

        expect(
          evaluations[0].metric
        ).toBe(
          "call_duration"
        );

        expect(
          evaluations[0].unit
        ).toBe(
          "seconds"
        );

        expect(
          evaluations[0].includedQuantity
        ).toBe(600);

        expect(
          evaluations[0].consumedQuantity
        ).toBe(720);

        expect(
          evaluations[0].remainingQuantity
        ).toBe(0);

        expect(
          evaluations[0].exhausted
        ).toBe(true);
      }
    );
  }
);
