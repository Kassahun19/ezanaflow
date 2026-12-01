import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { canManageWorkspace } from "@/lib/workspace";

describe("workspace permissions", () => {
  it("lets owners and admins manage the workspace", () => {
    expect(canManageWorkspace("owner")).toBe(true);
    expect(canManageWorkspace("admin")).toBe(true);
  });
  it("does not let other roles manage the workspace", () => {
    for (const role of ["developer", "editor", "viewer", "billing_manager"] as const) {
      expect(canManageWorkspace(role)).toBe(false);
    }
  });
});
