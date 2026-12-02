import { PendingButton } from "@/components/common/feedback/pending-button";

import { useState } from "react";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { api } from "@/lib/box/api";
import { ApiError } from "@78feet/api-client";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/dialogs/confirm-dialog";

type BookingConfirmation = {
  token: string;
  message: string;
};

export function BookButton({ instanceId }: { instanceId: string }) {
  const { router, pending, begin, setPending } = useActionFeedback();
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

  async function reserve(token?: string) {
    if (!begin()) return;
    try {
      await api("/api/v1/bookings", {
        method: "POST",
        body: JSON.stringify({ instanceId, ...(token ? { confirmationToken: token } : {}) }),
      });
      setConfirmation(null);
      toast.success("Reserva confirmada");
      void router.refresh("booking");
      void router.push("/calendario");
    } catch (error) {
      if (error instanceof ApiError && error.code === "CONFIRM_REQUIRED" && error.confirmationToken && error.bookingConfirmation) {
        setConfirmation({ token: error.confirmationToken, message: error.message });
        return;
      }
      toast.error(error instanceof Error ? error.message : "No se pudo reservar");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <PendingButton type="button" className="min-h-11 w-full" disabled={pending} onClick={() => void reserve()} pending={pending} pendingLabel={"Reservando…"}>
        {"Reservar"}
      </PendingButton>
      <ConfirmDialog
        open={confirmation !== null}
        onOpenChange={(open) => { if (!open && !pending) setConfirmation(null); }}
        title="Confirmar uso de bono"
        description={confirmation?.message ?? ""}
        confirmLabel="Reservar con bono"
        busyLabel="Reservando…"
        busy={pending}
        onConfirm={() => { if (confirmation) void reserve(confirmation.token); }}
      />
    </>
  );
}
