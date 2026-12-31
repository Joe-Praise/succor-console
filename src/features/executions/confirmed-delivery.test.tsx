import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), info: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { ExecutionRecordSchema, type ExecutionRecord } from "@/types";
import { deliveryLabel, deliveryTone } from "@/lib/status";
import { at, makeRecord } from "../../../test/fixtures";
import { CheckDelivery } from "./check-delivery";
import { confirmedDelivery } from "./confirmed-delivery";
import { diagnose } from "./diagnostics";
import { buildRunStations } from "./run-flow";
import { DeliveryPanel } from "./run-panels";
import { buildTimeline } from "./timeline";

const KEY = "callback:main";
type Outcome = NonNullable<ExecutionRecord["job"]["delivery"]>[string];
type Recon = NonNullable<ExecutionRecord["job"]["deliveryReconciliation"]>[string];

const UNKNOWN: Outcome = { outcome: "unknown", reason: "timeout", httpStatus: null, attempts: 1 };
const recon = (result: Recon["result"], reason: string | null = null): Recon => ({ result, reason, checkedAt: at(60_000), actor: "portal:u1" });
const quiz = (delivery: Outcome, r?: Recon, status = "dead") =>
  makeRecord({
    job: { status, runStatus: status === "dead" ? "error" : "success", delivery: { [KEY]: delivery }, ...(r ? { deliveryReconciliation: { [KEY]: r } } : {}) },
    checkpoints: [
      { name: "llm-completion", completedAt: at(8_000), usage: null },
      { name: `delivery:${KEY}`, completedAt: at(9_000), usage: null },
    ],
    effects: [],
  });

describe("a delivery made inside the run", () => {
  it.each<[string, ExecutionRecord, string, string, string, boolean]>([
    ["unknown", quiz(UNKNOWN), "Delivery outcome unknown", "Outcome unknown", "waiting", true],
    ["checked, unresolved", quiz(UNKNOWN, recon("unresolved", "too_recent")), "Delivery outcome unknown", "Outcome unknown", "waiting", true],
    ["checked, applied", quiz(UNKNOWN, recon("applied")), "Delivered — confirmed after the run ended", "Confirmed applied", "done", false],
    ["checked, not applied", quiz(UNKNOWN, recon("not_applied")), "Not delivered — confirmed with the receiving app", "Confirmed not applied", "failed", true],
    ["refused after a 5xx", quiz({ outcome: "rejected", httpStatus: 404, attempts: 2, mayHaveApplied: true }), "Delivery outcome unknown", "Outcome unknown", "waiting", true],
    ["refused", quiz({ outcome: "rejected", httpStatus: 404, attempts: 1 }), "The receiving app refused the result", "Failed (not retried)", "failed", false],
    ["never sent", quiz({ outcome: "failed", reason: "not_sent", attempts: 3 }), "The result was not delivered", "Dead-lettered", "failed", false],
    ["stored, then the run failed", quiz({ outcome: "persisted", httpStatus: 200, attempts: 1 }), "Delivered, but the run failed afterwards", "Delivered", "done", false],
    ["stored", quiz({ outcome: "persisted", httpStatus: 200, attempts: 1 }, undefined, "succeeded"), "Run succeeded and was delivered", "Delivered", "done", false],
  ])("%s", (_label, rec, title, label, station, checkable) => {
    const d = confirmedDelivery(rec)!;
    expect(diagnose(rec).title).toBe(title);
    expect(deliveryLabel(d)).toBe(label);
    expect(d.checkable).toBe(checkable);
    const stations = buildRunStations(rec);
    expect(stations.find((s) => s.key === "delivered")).toMatchObject({ state: station, eventKey: `checkpoint:delivery:${KEY}` });
    expect(stations.find((s) => s.key === "worked")?.state).toBe("done"); // the output was generated
  });

  it("never says nothing was delivered, or suggests regenerating, while it is unknown", () => {
    const d = diagnose(quiz(UNKNOWN));
    expect(d.explanation).not.toMatch(/nothing was delivered/i);
    expect(d.nextSteps.join(" ")).toMatch(/don't generate it again/i);
  });

  it("leaves other agents, and records from an older server, as they were", () => {
    expect(confirmedDelivery(makeRecord())).toBeNull();
    expect(confirmedDelivery(makeRecord({ job: { delivery: null } }))).toBeNull();
    expect(diagnose(makeRecord({ job: { status: "dead", runStatus: "error" }, effects: [] })).title).toBe("The run failed");
  });

  it("colours the run list by what is known", () => {
    expect(deliveryTone({ status: "dead", outcomeUnknown: true })).toBe("warning");
    expect(deliveryTone({ status: "dead", outcomeUnknown: false, reconciled: "applied" })).toBe("success");
    expect(deliveryTone({ status: "dead", outcomeUnknown: false })).toBe("error");
  });

  it("parses the server's record", () => {
    const wire = JSON.parse(JSON.stringify(quiz({ ...UNKNOWN, stage: "delivery" } as Outcome, recon("applied"))));
    const parsed = ExecutionRecordSchema.parse(wire);
    expect(confirmedDelivery(parsed)?.reconciliation).toMatchObject({ result: "applied", checkedAt: at(60_000) });
  });

  it("puts checks on the timeline by what they settled", () => {
    const rec = quiz(UNKNOWN);
    rec.audit = [["allowed", "too_recent"], ["refused", "query-timeout"], ["allowed", "applied"]].map(([outcome, category], i) => ({
      id: `a${i}`, ts: at(60_000 + i), action: "delivery.reconcile", outcome, category, actor: "portal:u1",
    }));
    expect(buildTimeline(rec).filter((e) => e.key.startsWith("audit:")).map((e) => [e.title, e.tone, e.category])).toEqual([
      ["Delivery checked, nothing new settled", "warning", "delivery"],
      ["Delivery check got no answer", "warning", "delivery"],
      ["Delivery confirmed as applied", "success", "delivery"],
    ]);
  });

  it("the delivery tab shows both what the run saw and the app's answer", () => {
    render(<DeliveryPanel record={quiz(UNKNOWN, recon("applied"))} base="/p" />);
    expect(screen.getByText("unknown · timeout")).toBeInTheDocument();
    expect(screen.getByText("It has this result")).toBeInTheDocument();
    expect(screen.queryByText(/no callback was recorded/i)).toBeNull();
  });
});

describe("CheckDelivery", () => {
  const fetchMock = vi.fn();
  beforeEach(() => { vi.stubGlobal("fetch", fetchMock); });
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); fetchMock.mockReset(); });

  function show(rec: ExecutionRecord, canCheck = true) {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    render(
      <QueryClientProvider client={client}>
        <CheckDelivery projectId="p1" jobId="job1" delivery={confirmedDelivery(rec)!} canCheck={canCheck} />
      </QueryClientProvider>,
    );
    return invalidate;
  }
  const reply = (status: number, body: unknown) => fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));
  const answered = (result: string, reason: string | null = null) =>
    reply(200, { recorded: true, reconciliation: { result, reason, checkedAt: "2026-12-31T00:00:00Z", actor: "portal:u1" } });

  it("asks once, then refreshes the run and the audit log", async () => {
    answered("applied");
    const invalidate = show(quiz(UNKNOWN));
    await userEvent.click(screen.getByRole("button", { name: "Check if it arrived" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledOnce());
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]).toMatchObject(["/api/bff/portal/projects/p1/jobs/job1/deliveries/callback%3Amain/reconcile", { method: "POST" }]);
    expect(invalidate.mock.calls.map(([f]) => f?.queryKey)).toEqual([["projects", "p1", "executions"], ["projects", "p1", "audit"]]);
  });

  it.each<[string, () => void, keyof typeof toast, RegExp]>([
    ["not applied", () => answered("not_applied"), "warning", /didn't arrive/],
    ["unresolved", () => answered("unresolved", "too_recent"), "info", /15 minutes/],
    ["receiver has no endpoint", () => reply(502, { error: "x", reason: "http_error", httpStatus: 404 }), "error", /doesn't support this check yet/],
    ["receiver timed out", () => reply(502, { error: "x", reason: "timeout", httpStatus: null }), "error", /too long/],
    ["nothing in doubt", () => reply(409, { error: "This delivery's outcome is not in doubt" }), "error", /not in doubt/],
  ])("%s", async (_label, arrange, kind, text) => {
    arrange();
    show(quiz(UNKNOWN, recon("unresolved", "too_recent")));
    await userEvent.click(screen.getByRole("button", { name: "Check again" }));
    await waitFor(() => expect(toast[kind]).toHaveBeenCalledWith(expect.stringMatching(text)));
  });

  it("offers no button to a non-admin, and nothing at all once settled as applied", () => {
    show(quiz(UNKNOWN), false);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/project admin can check/i)).toBeInTheDocument();
    show(quiz(UNKNOWN, recon("applied")));
    expect(screen.queryByRole("button")).toBeNull();
  });
});
