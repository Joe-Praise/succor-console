import type { DeliveryReconciliation, ExecutionRecord } from "@/types";
import type { Diagnosis } from "@/features/executions/diagnostics";

/**
 * Some agents (quiz-generator) deliver INSIDE the run, and the job succeeds only when the
 * receiving app confirms it stored the result. What the run saw is on `job.delivery`, and
 * what the app said later is on `job.deliveryReconciliation`.
 */
export interface ConfirmedDelivery {
  effectKey: string;
  /** In the effect vocabulary, so badges and labels treat it like any other delivery. */
  status: string;
  attempt: number;
  outcome: string;
  httpStatus: number | null;
  reason: string | null;
  /** The run couldn't tell whether the app stored it, and nothing has settled it since. */
  outcomeUnknown: boolean;
  /** An admin may ask the app: it was in doubt, and isn't confirmed as applied. */
  checkable: boolean;
  reconciled?: "applied" | "not_applied";
  reconciliation: DeliveryReconciliation | null;
}

const STATUS: Record<string, string> = {
  persisted: "succeeded", rejected: "failed", failed: "dead", unknown: "dead", suppressed: "cancelled",
};
const SEVERITY = ["dead", "failed", "cancelled", "succeeded"];

/** The least-settled in-run delivery, or null for agents that deliver after the run. */
export function confirmedDelivery(rec: ExecutionRecord): ConfirmedDelivery | null {
  const all = Object.entries(rec.job.delivery ?? {}).flatMap(([effectKey, d]): ConfirmedDelivery[] => {
    const status = STATUS[d.outcome];
    if (!status) return [];
    const reconciliation = rec.job.deliveryReconciliation?.[effectKey] ?? null;
    const reconciled =
      reconciliation?.result === "applied" || reconciliation?.result === "not_applied" ? reconciliation.result : undefined;
    const uncertain = d.outcome === "unknown" || d.mayHaveApplied === true;
    return [{
      effectKey, status, reconciliation, reconciled,
      attempt: d.attempts ?? 0,
      outcome: d.outcome,
      httpStatus: d.httpStatus ?? null,
      reason: d.reason ?? null,
      outcomeUnknown: uncertain && !reconciled,
      checkable: rec.job.status === "dead" && uncertain && reconciled !== "applied",
    }];
  });
  return all.sort((a, b) => SEVERITY.indexOf(a.status) - SEVERITY.indexOf(b.status))[0] ?? null;
}

/** Why a check settled nothing, in words. */
export function unresolvedText(reason: string | null | undefined): string {
  switch (reason) {
    case "too_recent":
      return "Nothing is stored there yet, but the app may still be processing it. Check again 15 minutes after the last attempt.";
    case "other_content":
      return "Different content is stored there. This delivery was never applied, or something newer has replaced it.";
    case "no_send_record":
      return "Nothing is stored there, but there's no record of when this was sent, so it can't be ruled out.";
    case "target_changed":
      return "Nothing is stored there, but this was sent to a different URL than the project uses now.";
    default:
      return "The app's answer didn't settle it.";
  }
}

/** The story of a run that ended `dead` because of its in-run delivery. */
export function diagnoseConfirmed(d: ConfirmedDelivery): Diagnosis {
  if (d.reconciled === "applied") {
    return {
      severity: "ok",
      layer: "delivery",
      title: "Delivered — confirmed after the run ended",
      explanation:
        "The run never got a confirmation, but the receiving app has since confirmed it stored this result. The job stays dead-lettered as a record of what the run saw.",
      nextSteps: ["Nothing to do. Generating again would replace the stored result and be billed again."],
    };
  }
  if (d.reconciled === "not_applied") {
    return {
      severity: "error",
      layer: "delivery",
      title: "Not delivered — confirmed with the receiving app",
      explanation: "The receiving app has nothing stored from this delivery.",
      nextSteps: ["If you still need the result, generate it again. That starts a new job, billed separately."],
    };
  }
  if (d.status === "succeeded") {
    return {
      severity: "warning",
      layer: "run",
      title: "Delivered, but the run failed afterwards",
      explanation: "The receiving app confirmed it stored this result. The run then failed before it could finish.",
      nextSteps: ["Don't generate it again just because of this error: that would replace the stored result and be billed again."],
    };
  }
  if (d.outcomeUnknown) {
    const checked = d.reconciliation;
    return {
      severity: "warning",
      layer: "delivery",
      title: "Delivery outcome unknown",
      explanation: checked
        ? `Checked, but still unknown. ${unresolvedText(checked.reason)}`
        : "The result was generated and sent, but the receiving app never confirmed it. It may already be stored there.",
      nextSteps: ["Don't generate it again until this is settled: that could replace a result that did arrive, and it's billed again."],
    };
  }
  if (d.outcome === "rejected") {
    return {
      severity: "error",
      layer: "delivery",
      title: "The receiving app refused the result",
      explanation: `The result was generated, but the app answered ${d.httpStatus ?? "with an error"}, so it wasn't stored or retried.`,
      nextSteps: ["Fix the cause in the receiving app (a missing record or a rotated callback key are common), then send a new request."],
    };
  }
  if (d.status === "cancelled") {
    return {
      severity: "warning",
      layer: "delivery",
      title: "The result was not sent",
      explanation: "The result was generated, but callbacks were suppressed on the server.",
      nextSteps: [],
    };
  }
  return {
    severity: "error",
    layer: "delivery",
    title: "The result was not delivered",
    explanation: "The result was generated, but it never reached the receiving app.",
    nextSteps: ["Check that the callback URL for this environment is reachable, then send a new request."],
  };
}
