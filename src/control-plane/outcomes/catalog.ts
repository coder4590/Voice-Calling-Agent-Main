export type SystemOutcomeDefinition = {
  key: string;
  name: string;
  description: string;
};

export const SYSTEM_OUTCOMES:
  readonly SystemOutcomeDefinition[] = [
    {
      key: "completed",
      name: "Completed",
      description:
        "The call completed successfully.",
    },
    {
      key: "failed",
      name: "Failed",
      description:
        "The call failed during execution.",
    },
    {
      key: "abandoned",
      name: "Abandoned",
      description:
        "The caller abandoned the interaction.",
    },
    {
      key: "transferred",
      name: "Transferred",
      description:
        "The call was transferred to another destination.",
    },
    {
      key: "voicemail",
      name: "Voicemail",
      description:
        "The interaction ended in voicemail.",
    },
    {
      key: "unresolved",
      name: "Unresolved",
      description:
        "The interaction ended without a resolved business result.",
    },
  ];
