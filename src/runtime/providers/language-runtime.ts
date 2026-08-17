import type { RuntimeContract } from "../contracts/types";
import {
  resolveProviderLanguage,
} from "./language-resolver";

export function resolveRuntimeProviderLanguage(
  contract: RuntimeContract
) {
  return resolveProviderLanguage(
    contract.provider,
    contract.languageProfile
  );
}
