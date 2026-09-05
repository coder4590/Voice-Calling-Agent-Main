import {
  CheckCircle2,
  Lock,
  Save,
  Settings2,
} from "lucide-react";
import {
  useMemo,
  useState,
} from "react";
import { useOutletContext } from "react-router-dom";

import { updateAgent } from "@/api/agents";
import type {
  Agent,
  AgentIdeState,
} from "@/types/agent";

type Context = {
  agent: Agent;
  ideState: AgentIdeState | null;
  setAgent: (agent: Agent) => void;
  refreshIdeState: () => Promise<void>;
};

type Capability =
  | "menu.read"
  | "inventory.check"
  | "order.create"
  | "order.update"
  | "promotion.apply";

type ToolDefinition = {
  capability: Capability;
  name: string;
  description: string;
  runtimeTools: string[];
};

const TOOLS: ToolDefinition[] = [
  {
    capability: "menu.read",
    name: "Menu & Catalog",
    description:
      "Allows the agent to look up menu items, prices, and catalog information during a conversation.",
    runtimeTools: ["query_menu_catalog"],
  },
  {
    capability: "inventory.check",
    name: "Inventory",
    description:
      "Allows the agent to check whether requested items are currently available.",
    runtimeTools: ["check_item_stock"],
  },
  {
    capability: "order.create",
    name: "Create Orders",
    description:
      "Allows the agent to create new customer orders.",
    runtimeTools: ["place_order"],
  },
  {
    capability: "order.update",
    name: "Update Orders",
    description:
      "Allows the agent to modify an existing customer order.",
    runtimeTools: ["place_order"],
  },
  {
    capability: "promotion.apply",
    name: "Promotions",
    description:
      "Allows the agent to apply supported promotion or discount codes.",
    runtimeTools: ["apply_promo_code"],
  },
];

export function ToolsPage() {
  const {
    agent,
    ideState,
    setAgent,
    refreshIdeState,
  } = useOutletContext<Context>();

  const capabilities =
    useMemo(
      () =>
        Array.isArray(
          ideState?.readiness
            ? agent.configuration?.enabled_capabilities
            : undefined,
        )
          ? (agent.configuration
              .enabled_capabilities as string[])
          : null,
      [agent.configuration, ideState],
    );

  const supportedCapabilities =
    useMemo(() => {
      const configured =
        capabilities ??
        [];

      return TOOLS.map((tool) => ({
        ...tool,
        enabled:
          capabilities === null
            ? true
            : configured.includes(
                tool.capability,
              ),
      }));
    }, [capabilities, ideState]);

  const [selected, setSelected] =
    useState<Capability[]>(() =>
      supportedCapabilities
        .filter((tool) => tool.enabled)
        .map((tool) => tool.capability),
    );

  const [saving, setSaving] =
    useState(false);
  const [saved, setSaved] =
    useState(false);
  const [error, setError] =
    useState<string | null>(null);

  function toggle(
    capability: Capability,
  ) {
    setSaved(false);

    setSelected((current) =>
      current.includes(capability)
        ? current.filter(
            (item) =>
              item !== capability,
          )
        : [
            ...current,
            capability,
          ],
    );
  }

  async function save() {
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const result =
        await updateAgent(
          agent.id,
          {
            configuration: {
              ...agent.configuration,
              enabled_capabilities:
                selected,
            },
          },
        );

      setAgent(result.agent);

      await refreshIdeState();

      setSaved(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to save tools.",
      );
    } finally {
      setSaving(false);
    }
  }

  const dirty =
    JSON.stringify(selected) !==
    JSON.stringify(
      supportedCapabilities
        .filter((tool) => tool.enabled)
        .map((tool) => tool.capability),
    );

  return (
    <div className="page tools-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">
            Agent workspace / Tools
          </p>

          <h2>
            Tools & Integrations
          </h2>

          <p className="page-description">
            Control which runtime capabilities
            this Agent can use during live
            conversations.
          </p>
        </div>

        <Settings2 size={20} />
      </section>

      <section className="panel tools-lifecycle-banner">
        <div>
          <span className="panel-kicker">
            Agent revision
          </span>

          <strong>
            Revision{" "}
            {ideState?.revision.number ??
              "—"}
          </strong>

          <p>
            Tool changes create a new
            Agent revision and require
            testing again before
            deployment.
          </p>
        </div>

        {ideState?.testing.status ===
        "passed" ? (
          <span className="tool-status-badge warning">
            <Lock size={13} />
            Changes require re-test
          </span>
        ) : (
          <span className="tool-status-badge">
            <CheckCircle2 size={13} />
            Configuration editable
          </span>
        )}
      </section>

      {error && (
        <div className="form-error">
          {error}
        </div>
      )}

      {saved && (
        <div className="success-banner">
          Tools saved. A new Agent revision
          is now awaiting testing.
        </div>
      )}

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">
              Runtime capabilities
            </span>

            <h3>
              What can this Agent do?
            </h3>

            <p className="panel-description">
              These capabilities come from
              the selected Agent Type and
              map directly to runtime tools.
            </p>
          </div>

          <Settings2 size={18} />
        </div>

        <div className="tools-list">
          {supportedCapabilities.map(
            (tool) => {
              const enabled =
                selected.includes(
                  tool.capability,
                );

              return (
                <div
                  className={`tool-row ${
                    enabled
                      ? "enabled"
                      : "disabled"
                  }`}
                  key={
                    tool.capability
                  }
                >
                  <div className="tool-row-copy">
                    <div className="tool-row-title">
                      <strong>
                        {tool.name}
                      </strong>

                      <code>
                        {tool.capability}
                      </code>
                    </div>

                    <p>
                      {tool.description}
                    </p>

                    <div className="tool-runtime">
                      Runtime:{" "}
                      {tool.runtimeTools.join(
                        ", ",
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`tool-toggle ${
                      enabled
                        ? "active"
                        : ""
                    }`}
                    aria-pressed={enabled}
                    onClick={() =>
                      toggle(
                        tool.capability,
                      )
                    }
                  >
                    <span />
                    {enabled
                      ? "Enabled"
                      : "Disabled"}
                  </button>
                </div>
              );
            },
          )}
        </div>

        <div className="tools-save-bar">
          <span>
            {dirty
              ? "Unsaved capability changes"
              : "Configuration is up to date"}
          </span>

          <button
            className="primary-button"
            type="button"
            onClick={() => void save()}
            disabled={
              saving ||
              !dirty
            }
          >
            <Save size={15} />

            {saving
              ? "Saving..."
              : "Save tools"}
          </button>
        </div>
      </section>
    </div>
  );
}
