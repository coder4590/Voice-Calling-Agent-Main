export type AgentTypeStatus = "draft" | "active" | "deprecated";

export type AgentTypeCategory =
  | "commerce"
  | "support"
  | "appointments"
  | "sales"
  | "hospitality"
  | "general";

export type AgentCapability =
  | "menu.read"
  | "inventory.check"
  | "order.create"
  | "order.update"
  | "promotion.apply"
  | "knowledge.search";

export type AgentConfigurationFieldType =
  | "text"
  | "textarea"
  | "number"
  | "boolean"
  | "select"
  | "multiselect";

export type AgentConfigurationField = {
  key: string;
  label: string;
  type: AgentConfigurationFieldType;
  required: boolean;
  customerEditable: boolean;
  options?: string[];
};

export type AgentType = {
  key: string;
  version: number;

  name: string;
  description: string;

  category: AgentTypeCategory;
  status: AgentTypeStatus;

  capabilities: AgentCapability[];

  configurationSchema: AgentConfigurationField[];

  runtimeProfile: string;
};