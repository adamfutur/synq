import { useQuery } from "@tanstack/react-query";
import Sidebar from "@/components/layout/sidebar";
import ConnectionActions from "@/components/matches/connection-actions";
import type { ConnectionStatus } from "@shared/connections";
import { Link } from "wouter";

type Item = { user: { id: string; name: string; username: string }; status: ConnectionStatus };
export default function ConnectionsPage() {
  const { data, isLoading, isError } = useQuery<Item[]>({ queryKey: ["/api/connections"], staleTime: 0, refetchInterval: 5000 });
  const groups = [{ status: "incoming", title: "Incoming requests" }, { status: "outgoing", title: "Sent requests" }, { status: "accepted", title: "Connections" }, { status: "blocked", title: "Blocked accounts" }];
  return <div className="min-h-screen bg-dark-bg"><Sidebar/><main className="ml-64 p-8 max-w-5xl">
    <h1 className="text-3xl font-bold gradient-text mb-2">Connections</h1>
    <p className="text-gray-400 mb-6">You decide who can message you. Blocking removes the connection; unblocking does not restore it.</p>
    {isLoading && <p className="text-gray-400">Loading…</p>}
    {isError && <p className="text-red-400">Could not load connections. Try refreshing.</p>}
    {groups.map(group => <section key={group.status} className="glass-morphism rounded-xl p-5 mb-4">
      <h2 className="text-lg text-white font-semibold mb-3">{group.title}</h2>
      {!data?.some(row => row.status === group.status) && <p className="text-sm text-gray-400">None yet</p>}
      {data?.filter(row => row.status === group.status).map(({ user }) => <div key={user.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-700 py-3">
        <div><p className="text-white font-medium">{user.name}</p><p className="text-sm text-gray-400">@{user.username}</p></div>
        <div className="flex flex-wrap items-center gap-2"><ConnectionActions userId={user.id}/>{group.status === "accepted" && <Link href="/messages" className="text-neon-cyan text-sm">Chat</Link>}</div>
      </div>)}
    </section>)}
  </main></div>;
}
