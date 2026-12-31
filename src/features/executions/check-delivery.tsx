"use client";

import { Loader2Icon, SearchCheckIcon } from "lucide-react";
import { toast } from "sonner";

import { ApiError } from "@/api/client";
import { Button } from "@/components/ui/button";
import { unresolvedText, type ConfirmedDelivery } from "@/features/executions/confirmed-delivery";
import { useReconcileDelivery } from "@/features/executions/hooks";

function failureText(err: unknown): string {
  if (!(err instanceof ApiError)) return "Couldn't check the delivery. Try again.";
  if (err.status === 502) {
    const d = err.data as { reason?: unknown; httpStatus?: unknown } | null;
    if (d?.httpStatus === 404) return "The receiving app doesn't support this check yet. Nothing was changed.";
    if (d?.reason === "timeout") return "The receiving app took too long to answer. Try again shortly.";
    return "The receiving app couldn't be asked. Nothing was changed.";
  }
  if (err.status === 404) return "This delivery wasn't found, or the server doesn't support this check yet.";
  return err.message;
}

/** Ask the receiving app whether an uncertain delivery arrived. It never resends or
 *  regenerates. The API enforces project admin; `canCheck` only decides what to show. */
export function CheckDelivery({
  projectId,
  jobId,
  delivery,
  canCheck,
}: {
  projectId: string;
  jobId: string;
  delivery: ConfirmedDelivery;
  canCheck: boolean;
}) {
  const check = useReconcileDelivery(projectId);
  if (!delivery.checkable) return null;
  if (!canCheck) return <p className="max-w-40 text-xs text-muted-foreground">A project admin can check whether it arrived.</p>;

  return (
    <Button
      size="sm"
      disabled={check.isPending}
      title="Asks the receiving app. Nothing is resent."
      onClick={() =>
        check.mutate(
          { jobId, effectKey: delivery.effectKey },
          {
            onSuccess: ({ reconciliation: r }) => {
              if (r.result === "applied") toast.success("It arrived: the receiving app has this result.");
              else if (r.result === "not_applied") toast.warning("It didn't arrive: the receiving app has nothing from this delivery.");
              else toast.info(`Still unknown. ${unresolvedText(r.reason)}`);
            },
            onError: (err) => toast.error(failureText(err)),
          },
        )
      }
    >
      {check.isPending ? <Loader2Icon className="animate-spin" /> : <SearchCheckIcon />}
      {delivery.reconciliation ? "Check again" : "Check if it arrived"}
    </Button>
  );
}
