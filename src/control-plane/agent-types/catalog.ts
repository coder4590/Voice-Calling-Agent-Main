import type { AgentType } from "./types";

export const RESTAURANT_ORDER_AGENT_V1: AgentType = {
  key: "restaurant_order",
  version: 1,

  name: "Restaurant Order Agent",
  description:
    "A voice agent specialized in taking and managing restaurant orders.",

  category: "commerce",
  status: "active",

  capabilities: [
    "menu.read",
    "inventory.check",
    "order.create",
    "order.update",
    "promotion.apply",
  ],

  configurationSchema: [
    {
      key: "business_name",
      label: "Business Name",
      type: "text",
      required: true,
      customerEditable: true,
    },
    {
      key: "business_description",
      label: "Business Description",
      type: "textarea",
      required: false,
      customerEditable: true,
    },
    {
      key: "language",
      label: "Language",
      type: "select",
      required: true,
      customerEditable: true,
    },
    {
      key: "voice",
      label: "Voice",
      type: "select",
      required: true,
      customerEditable: true,
    },
  ],

  runtimeProfile: "voice_ordering_v1",
};