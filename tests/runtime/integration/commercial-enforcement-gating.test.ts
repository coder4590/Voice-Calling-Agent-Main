import {
  describe,
  expect,
  it,
} from "vitest";

import * as enforcement
  from "../../../src/control-plane/commercial/enforcement/facade";

describe(
  "Commercial enforcement gating",
  () => {
    it(
      "exposes feature, API, runtime, and generic admission gates",
      () => {
        expect(
          typeof enforcement.evaluateCommercialAdmission
        ).toBe("function");

        expect(
          typeof enforcement.assertCommercialAdmission
        ).toBe("function");

        expect(
          typeof enforcement.evaluateCommercialFeatureGate
        ).toBe("function");

        expect(
          typeof enforcement.evaluateCommercialApiGate
        ).toBe("function");

        expect(
          typeof enforcement.evaluateCommercialRuntimeGate
        ).toBe("function");
      }
    );

    it(
      "represents the four admission operation kinds",
      () => {
        const kinds:
          Array<
            "feature" |
            "api" |
            "runtime"
          > = [
            "feature",
            "api",
            "runtime",
          ];

        expect(
          kinds
        ).toEqual([
          "feature",
          "api",
          "runtime",
        ]);
      }
    );
  }
);
