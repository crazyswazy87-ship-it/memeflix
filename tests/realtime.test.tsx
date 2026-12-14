import { describe, it, expect, vi } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const h = vi.hoisted(() => ({ cb: null as null | ((e: any) => void), unsub: vi.fn() }));

vi.mock("../src/lib/appwrite/config", () => ({
  appwriteConfig: { databaseId: "DB", notificationsCollectionId: "notifications" },
  client: { subscribe: (_c: string, cb: any) => { h.cb = cb; return h.unsub; } },
  databases: {}, storage: {}, account: {}, avatars: {},
}));
const getSender = vi.hoisted(() => vi.fn());
vi.mock("../src/lib/appwrite/api", () => ({ getNotificationSender: getSender }));
vi.mock("../src/lib/react-query/queriesAndMutations", () => ({
  notificationsKey: (id: string) => ["GET_NOTIFICATIONS", id],
}));

import { useNotificationsRealtime } from "../src/hooks/useNotificationsRealtime";

describe("useNotificationsRealtime", () => {
  it("pushes my new notification into the cache (with sender), ignores other users', unsubscribes on unmount", async () => {
    getSender.mockResolvedValue({ $id: "s1", username: "sam" });
    const qc = new QueryClient();
    qc.setQueryData(["GET_NOTIFICATIONS", "me"], { total: 1, documents: [{ $id: "old", isRead: true }] });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    const { unmount } = renderHook(() => useNotificationsRealtime("me"), { wrapper });

    await act(async () => { h.cb!({ events: ["databases.DB.collections.notifications.documents.n1.create"], payload: { $id: "n1", receiver: "me", sender: "s1", isRead: false } }); });
    await waitFor(() => expect((qc.getQueryData<any>(["GET_NOTIFICATIONS", "me"])).documents[0].$id).toBe("n1"));
    expect(qc.getQueryData<any>(["GET_NOTIFICATIONS", "me"]).documents[0].sender.username).toBe("sam");

    await act(async () => { h.cb!({ events: ["x.create"], payload: { $id: "zzz", receiver: "someone-else", sender: "s1" } }); });
    expect(qc.getQueryData<any>(["GET_NOTIFICATIONS", "me"]).documents.map((d: any) => d.$id)).toEqual(["n1", "old"]);

    await act(async () => { h.cb!({ events: ["x.update"], payload: { $id: "n1", receiver: "me", sender: "s1", isRead: true } }); });
    const n1 = qc.getQueryData<any>(["GET_NOTIFICATIONS", "me"]).documents[0];
    expect(n1.isRead).toBe(true);
    expect(n1.sender.username).toBe("sam"); // update must not wipe the attached sender

    unmount();
    expect(h.unsub).toHaveBeenCalled();
  });
});
