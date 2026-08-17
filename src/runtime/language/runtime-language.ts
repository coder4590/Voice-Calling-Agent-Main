import type { RuntimeContract } from "../contracts/types";
import type { RuntimeAgent } from "../agents/adapter";
import type { TestRuntimeAgent } from "../agents/test-adapter";

export function resolveRuntimeLanguage(
  runtimeContract: RuntimeContract | undefined,
  runtimeAgent:
    | RuntimeAgent
    | TestRuntimeAgent
    | undefined
): string {
  if (
    runtimeContract?.languageProfile.normalization ===
    "roman_urdu"
  ) {
    return "roman_urdu";
  }

  return (
    runtimeContract?.languageProfile.language ||
    runtimeAgent?.language ||
    "roman_urdu"
  );
}
