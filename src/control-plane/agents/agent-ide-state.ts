import { db } from "../../db/postgres/client";
import { checkAgentReadiness } from "./readiness";
import { findAgent } from "./service";
import {
  listTestExecutions,
  type TestExecution,
} from "./test-execution-service";
import {
  listAgentDeployments,
  type AgentDeployment,
} from "./deployment-service";
import {
  getDeploymentStaleness,
} from "./stale-deployment-service";
import { checkAgentKnowledgeReadiness, type AgentKnowledgeReadiness } from "./knowledge-readiness";

export type AgentIdeStepState =
  | "complete"
  | "action_required"
  | "locked";

export type AgentIdeStep = {
  key:
    | "behavior"
    | "voice"
    | "knowledge"
    | "tools"
    | "channels"
    | "testing"
    | "deployment";
  label: string;
  description: string;
  route: string;
  state: AgentIdeStepState;
  reason: string | null;
};

export type AgentIdeState = {
  agentId: string;

  readiness: ReturnType<typeof checkAgentReadiness>;

  knowledge: AgentKnowledgeReadiness;

  revision: {
    id: string | null;
    number: number | null;
  };

  testing: {
    status:
      | "not_tested"
      | "pending"
      | "running"
      | "passed"
      | "failed"
      | "stale";
    executionId: string | null;
    revisionId: string | null;
  };

  deployment: {
    status:
      | "not_deployed"
      | "deploying"
      | "live"
      | "failed"
      | "stale";
    deploymentId: string | null;
    revisionId: string | null;
  };

  steps: AgentIdeStep[];

  nextAction: {
    key: AgentIdeStep["key"];
    label: string;
    route: string;
    reason: string;
  };
};

async function getLatestRevision(
  organizationId: string,
  agentId: string,
) {
  const result = await db.query(
    `
      SELECT
        id,
        revision_number
      FROM agent_revisions
      WHERE organization_id = $1
        AND agent_id = $2
      ORDER BY revision_number DESC
      LIMIT 1
    `,
    [organizationId, agentId],
  );

  if (result.rows.length === 0) {
    return null;
  }

  return {
    id: result.rows[0].id as string,
    number: Number(result.rows[0].revision_number),
  };
}

function latestExecution(
  executions: TestExecution[],
) {
  return executions
    .slice()
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime(),
    )[0] ?? null;
}

function latestDeployment(
  deployments: AgentDeployment[],
) {
  return deployments
    .slice()
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime(),
    )[0] ?? null;
}

export async function getAgentIdeState(
  organizationId: string,
  agentId: string,
): Promise<AgentIdeState | null> {
  const agent = await findAgent(
    organizationId,
    agentId,
  );

  if (!agent) {
    return null;
  }

  const readiness =
    checkAgentReadiness(agent);

  const knowledge = await checkAgentKnowledgeReadiness(
    organizationId,
    agent,
  );

  const revision =
    await getLatestRevision(
      organizationId,
      agentId,
    );

  const executions =
    await listTestExecutions(
      organizationId,
      agentId,
    );

  const deployments =
    await listAgentDeployments(
      organizationId,
      agentId,
    );

  const execution =
    latestExecution(executions);

  const deployment =
    latestDeployment(deployments);

  let testing:
    AgentIdeState["testing"];

  if (!execution) {
    testing = {
      status: "not_tested",
      executionId: null,
      revisionId: null,
    };
  } else if (
    revision &&
    execution.revisionId !== revision.id
  ) {
    testing = {
      status: "stale",
      executionId: execution.id,
      revisionId: execution.revisionId,
    };
  } else {
    testing = {
      status:
        execution.status === "completed"
          ? "passed"
          : execution.status === "failed"
            ? "failed"
            : execution.status === "running"
              ? "running"
              : "pending",
      executionId: execution.id,
      revisionId: execution.revisionId,
    };
  }

  let deploymentState:
    AgentIdeState["deployment"];

  if (!deployment) {
    deploymentState = {
      status: "not_deployed",
      deploymentId: null,
      revisionId: null,
    };
  } else {
    const staleness =
      await getDeploymentStaleness(
        organizationId,
        deployment.id,
      );

    if (staleness?.isStale) {
      deploymentState = {
        status: "stale",
        deploymentId: deployment.id,
        revisionId: deployment.revisionId,
      };
    } else {
      deploymentState = {
        status:
          deployment.status === "active"
            ? "live"
            : deployment.status === "deploying"
              ? "deploying"
              : "failed",
        deploymentId: deployment.id,
        revisionId: deployment.revisionId,
      };
    }
  }

  const buildReady = readiness.ready && knowledge.ready;

  const steps: AgentIdeStep[] = [
    {
      key: "behavior",
      label: "Behavior",
      description:
        "Configure how your Agent behaves.",
      route: "behavior",
      state: readiness.issues.some(
        (issue) =>
          issue.code ===
          "INVALID_CONFIGURATION",
      )
        ? "action_required"
        : "complete",
      reason:
        readiness.issues.find(
          (issue) =>
            issue.code ===
            "INVALID_CONFIGURATION",
        )?.message ?? null,
    },
    {
      key: "voice",
      label: "Voice & Language",
      description:
        "Configure the Agent's voice and language.",
      route: "voice",
      state: readiness.issues.some(
        (issue) =>
          issue.code ===
          "RUNTIME_PROFILE_MISSING",
      )
        ? "action_required"
        : "complete",
      reason:
        readiness.issues.find(
          (issue) =>
            issue.code ===
            "RUNTIME_PROFILE_MISSING",
        )?.message ?? null,
    },
    {
      key: "knowledge",
      label: "Knowledge",
      description:
        "Connect knowledge your Agent can use.",
      route: "knowledge",
      state: knowledge.ready
        ? "complete"
        : "action_required",
      reason:
        knowledge.issues[0] ??
        (knowledge.ready ? null : "Complete Knowledge setup."),
    },
    {
      key: "tools",
      label: "Tools & Integrations",
      description:
        "Configure capabilities and integrations.",
      route: "tools",
      state: readiness.issues.some(
        (issue) =>
          issue.code ===
          "CAPABILITIES_MISSING",
      )
        ? "action_required"
        : "complete",
      reason:
        readiness.issues.find(
          (issue) =>
            issue.code ===
            "CAPABILITIES_MISSING",
        )?.message ?? null,
    },
    {
      key: "channels",
      label: "Phone Numbers",
      description:
        "Connect production communication channels.",
      route: "phone-numbers",
      state:
        "complete",
      reason:
        null,
    },
    {
      key: "testing",
      label: "Testing",
      description:
        "Validate the current Agent revision.",
      route: "testing",
      state:
        !buildReady
          ? "locked"
          : testing.status === "passed"
            ? "complete"
            : "action_required",
      reason:
        !buildReady
          ? "Complete the required configuration before testing."
          : testing.status === "stale"
            ? "Your current revision changed. Test it again."
            : testing.status === "failed"
              ? "The latest test failed. Fix the Agent and test again."
              : testing.status === "passed"
                ? null
                : "The current revision has not passed testing.",
    },
    {
      key: "deployment",
      label: "Deployment",
      description:
        "Promote the validated revision to production.",
      route: "deployments",
      state:
        !buildReady ||
        testing.status !== "passed"
          ? "locked"
          : deploymentState.status === "stale"
            ? "action_required"
            : deploymentState.status === "live"
              ? "complete"
              : "action_required",
      reason:
        !buildReady
          ? "Complete Agent configuration first."
          : testing.status !== "passed"
            ? "The current revision must pass testing before deployment."
            : deploymentState.status === "stale"
              ? "Production is running an older revision."
              : deploymentState.status === "live"
                ? null
                : "The current revision is ready for deployment.",
    },
  ];

  const next =
    steps.find(
      (step) =>
        step.state === "action_required",
    ) ??
    steps.find(
      (step) =>
        step.state !== "complete",
    ) ??
    steps[steps.length - 1];

  return {
    agentId,
    readiness,
    knowledge,
    revision,
    testing,
    deployment: deploymentState,
    steps,
    nextAction: {
      key: next.key,
      label:
        next.key === "testing"
          ? "Test Agent"
          : next.key === "deployment"
            ? "Deploy Agent"
            : `Configure ${next.label}`,
      route: next.route,
      reason:
        next.reason ??
        next.description,
    },
  };
}
