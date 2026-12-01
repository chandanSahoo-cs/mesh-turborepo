import { useMutation } from "convex/react";
import { useCallback, useState } from "react";
import { api } from "../../../../convex/_generated/api";

export const useUpdateName = () => {
  const [isPending, setIsPending] = useState(false);
  const mutation = useMutation(api.users.updateName);

  const updateName = useCallback(
    async (name: string) => {
      setIsPending(true);
      try {
        await mutation({ name });
        return true;
      } catch {
        return false;
      } finally {
        setIsPending(false);
      }
    },
    [mutation]
  );

  return { updateName, isPending };
};
