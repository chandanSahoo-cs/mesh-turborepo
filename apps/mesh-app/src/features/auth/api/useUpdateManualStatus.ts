import { useMutation } from "convex/react";
import { useCallback, useState } from "react";
import { api } from "../../../../convex/_generated/api";

export type ManualStatus = "online" | "idle" | "dnd" | "offline";

export const useUpdateManualStatus = () => {
  const [isPending, setIsPending] = useState(false);
  const mutation = useMutation(api.users.updateManualStatus);

  const updateManualStatus = useCallback(
    async (status: ManualStatus) => {
      setIsPending(true);
      try {
        await mutation({ status });
        return true;
      } catch {
        return false;
      } finally {
        setIsPending(false);
      }
    },
    [mutation]
  );

  return { updateManualStatus, isPending };
};
