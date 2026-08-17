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
      key: "business_tagline",
      label: "Business Tagline",
      type: "text",
      required: false,
      customerEditable: true,
    },
    {
      key: "business_alias",
      label: "Business Alias",
      type: "text",
      required: false,
      customerEditable: true,
    },
    {
      key: "language",
      label: "Language",
      type: "select",
      required: true,
      customerEditable: true,
      options: [
        "roman_urdu",
        "urdu",
        "punjabi",
        "saraiki",
        "sindhi",
        "pashto",
        "english",
      ],
    },
    {
      key: "behavior_tone",
      label: "Behavior Tone",
      type: "select",
      required: false,
      customerEditable: true,
      options: [
        "warm",
        "professional",
        "friendly",
      ],
    },
    {
      key: "behavior_response_length",
      label: "Response Length",
      type: "select",
      required: false,
      customerEditable: true,
      options: [
        "concise",
        "balanced",
        "detailed",
      ],
    },
    {
      key: "behavior_confirmation_style",
      label: "Confirmation Style",
      type: "select",
      required: false,
      customerEditable: true,
      options: [
        "minimal",
        "standard",
        "explicit",
      ],
    },
    {
      key: "greeting_text",
      label: "Greeting",
      type: "text",
      required: false,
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