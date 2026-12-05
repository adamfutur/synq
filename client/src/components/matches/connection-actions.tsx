import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { ConnectionAction, ConnectionStatus } from "@shared/connections";

export function useConnection(userId: string) {
  const { toast } = useToast();
  const key = ["/api/connections", userId];
  const query = useQuery<{ status: ConnectionStatus }>({ queryKey: key, staleTime: 0, refetchInterval: 10000 });
  const mutation = useMutation({
    mutationFn: async (action: ConnectionAction) => {
      const response = await apiRequest("POST", "/api/connections/" + userId, { action });
      return await response.json() as { status: ConnectionStatus };
    },
    onSuccess: data => {
      queryClient.setQueryData(key, data);
      for (const path of ["/api/connections", "/api/matches", "/api/matches/suggestions", "/api/ai/semantic-matches", "/api/conversations"]) {
        queryClient.invalidateQueries({ queryKey: [path] });
      }
    },
    onError: () => toast({ title: "Connection action failed", description: "Refresh the connection status and try again.", variant: "destructive" }),
  });
  return { status: query.data?.status, error: query.isError, busy: mutation.isPending, act: mutation.mutate };
}

export default function ConnectionActions({ userId }: { userId: string }) {
  const { status, error, busy, act } = useConnection(userId);
  if (error) return <span className="text-xs text-gray-400">Connection unavailable</span>;
  if (!status) return <span className="text-xs text-gray-400">Loading connection…</span>;
  const button = (action: ConnectionAction, label: string) => (
    <Button key={action} size="sm" variant="outline" disabled={busy} onClick={() => { if (action !== "block" || window.confirm("Block this account and remove the connection?")) act(action); }}>{label}</Button>
  );
  return <div className="flex flex-wrap items-center gap-2">
    {status === "none" && button("request", "Connect")}
    {status === "incoming" && <>{button("accept", "Accept")}{button("decline", "Decline")}</>}
    {status === "outgoing" && <><span className="text-xs text-gray-400">Request sent</span>{button("disconnect", "Cancel")}</>}
    {status === "accepted" && <><span className="text-xs text-green-400">Connected</span>{button("disconnect", "Remove")}</>}
    {status === "declined" && <span className="text-xs text-gray-400">Request unavailable</span>}
    {status === "blocked" ? button("unblock", "Unblock") : status !== "unavailable" && button("block", "Block")}
    {status === "unavailable" && <span className="text-xs text-gray-400">Connection unavailable</span>}
  </div>;
}
