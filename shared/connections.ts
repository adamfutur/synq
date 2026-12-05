export type ConnectionAction = "request" | "accept" | "decline" | "disconnect" | "block" | "unblock";
export type ConnectionStatus = "none" | "incoming" | "outgoing" | "accepted" | "declined" | "blocked" | "unavailable";
export type ConnectionView = { userId: string; status: ConnectionStatus };
