import { describe, it, expect, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({
  listDocuments: vi.fn(),
  getDocument: vi.fn(),
  createDocument: vi.fn(),
  updateDocument: vi.fn(),
  deleteDocument: vi.fn(),
  incrementDocumentAttribute: vi.fn(),
  decrementDocumentAttribute: vi.fn(),
}));

vi.mock("../src/lib/appwrite/config", () => ({
  databases: db,
  storage: {}, account: {}, avatars: {}, client: {},
  appwriteConfig: {
    databaseId: "DB", postCollectionId: "posts", userCollectionId: "users",
    likesCollectionId: "likes", savesCollectionId: "saves", followsCollectionId: "follows",
    notesCollectionId: "notes", notificationsCollectionId: "notifications",
    reportsCollectionId: "reports", statsCollectionId: "platform_stats", storageId: "bucket",
  },
}));

import {
  getNotifications, loadMyPostState, loadFollowState, likePost, followUser, getAdminAnalytics,
} from "../src/lib/appwrite/api";

beforeEach(() => { vi.resetAllMocks(); });

describe("N+1 fixes", () => {
  it("getNotifications: 30 notifications from 30 different senders = 2 requests (was 31)", async () => {
    const docs = Array.from({ length: 30 }, (_, i) => ({ $id: `n${i}`, sender: `s${i}`, type: "like" }));
    db.listDocuments
      .mockResolvedValueOnce({ total: 30, documents: docs })
      .mockResolvedValueOnce({ total: 30, documents: docs.map((d) => ({ $id: d.sender, username: d.sender })) });
    const res = await getNotifications("me");
    expect(db.listDocuments).toHaveBeenCalledTimes(2);
    expect(db.getDocument).not.toHaveBeenCalled();
    expect(res.documents[7].sender.username).toBe("s7");
  });

  it("loadMyPostState: 10 posts mounting together = 2 requests (likes + saves), each resolved correctly", async () => {
    db.listDocuments.mockImplementation(async (_d: string, col: string) => ({
      total: 1,
      documents: col === "likes" ? [{ $id: "L3", post: "p3", emoji: "e9" }] : [{ $id: "S5", post: "p5" }],
    }));
    const states = await Promise.all(Array.from({ length: 10 }, (_, i) => loadMyPostState("me", `p${i}`)));
    expect(db.listDocuments).toHaveBeenCalledTimes(2);
    expect(states[3]).toEqual({ likeId: "L3", emoji: "e9", saveId: null });
    expect(states[5]).toEqual({ likeId: null, emoji: null, saveId: "S5" });
    expect(states[0]).toEqual({ likeId: null, emoji: null, saveId: null });
  });

  it("loadFollowState: 12 user cards = 1 request", async () => {
    db.listDocuments.mockResolvedValue({ total: 1, documents: [{ $id: "F2", followingId: "u2" }] });
    const r = await Promise.all(Array.from({ length: 12 }, (_, i) => loadFollowState("me", `u${i}`)));
    expect(db.listDocuments).toHaveBeenCalledTimes(1);
    expect(r[2]).toBe("F2");
    expect(r[3]).toBeNull();
  });
});

describe("likePost", () => {
  const post = { $id: "p1", $createdAt: new Date().toISOString(), creator: "author", likesCount: 1, savesCount: 0, repostCount: 0 };

  it("create: 1 create + 1 atomic increment (+score write, +notification), NO recount/list", async () => {
    db.createDocument.mockResolvedValue({ $id: "L1" });
    db.incrementDocumentAttribute.mockResolvedValue(post);
    db.updateDocument.mockResolvedValue(post);
    const r = await likePost({ postId: "p1", userId: "me", emoji: "e1", existingLikeId: null, existingEmoji: null });
    expect(r).toMatchObject({ action: "created", likeId: "L1", likesCount: 1 });
    expect(db.listDocuments).not.toHaveBeenCalled();
    expect(db.incrementDocumentAttribute).toHaveBeenCalledWith(expect.objectContaining({ attribute: "likesCount", value: 1 }));
  });

  it("same emoji with known like id: deletes + atomic decrement", async () => {
    db.deleteDocument.mockResolvedValue({});
    db.decrementDocumentAttribute.mockResolvedValue({ ...post, likesCount: 0 });
    db.updateDocument.mockResolvedValue({});
    const r = await likePost({ postId: "p1", userId: "me", emoji: "e1", existingLikeId: "L1", existingEmoji: "e1" });
    expect(r.action).toBe("removed");
    expect(db.deleteDocument).toHaveBeenCalledWith("DB", "likes", "L1");
    expect(db.createDocument).not.toHaveBeenCalled();
  });

  it("a failing like THROWS (so the UI can roll back) instead of returning undefined", async () => {
    db.createDocument.mockRejectedValue(Object.assign(new Error("denied"), { code: 401 }));
    await expect(likePost({ postId: "p1", userId: "me", emoji: "e1", existingLikeId: null, existingEmoji: null })).rejects.toThrow();
  });

  it("duplicate notification (409) never fails the like", async () => {
    db.createDocument
      .mockResolvedValueOnce({ $id: "L1" })
      .mockRejectedValueOnce(Object.assign(new Error("exists"), { code: 409 }));
    db.incrementDocumentAttribute.mockResolvedValue(post);
    db.updateDocument.mockResolvedValue(post);
    await expect(likePost({ postId: "p1", userId: "me", emoji: "e1", existingLikeId: null, existingEmoji: null })).resolves.toMatchObject({ action: "created" });
  });
});

describe("follow", () => {
  it("follow = 1 create + 2 atomic counters (was: create + 4 list calls + 2 updates)", async () => {
    db.createDocument.mockResolvedValue({ $id: "F1" });
    db.incrementDocumentAttribute.mockResolvedValue({});
    await followUser("a", "b");
    expect(db.listDocuments).not.toHaveBeenCalled();
    expect(db.incrementDocumentAttribute).toHaveBeenCalledTimes(2);
  });
});

describe("admin analytics", () => {
  it("never downloads documents in bulk: only limit(1) counts + top 10 + one stats doc", async () => {
    db.listDocuments.mockResolvedValue({ total: 123, documents: [] });
    db.getDocument.mockResolvedValue({ totalLikes: 10, totalSaves: 5, totalReposts: 2 });
    const r = await getAdminAnalytics();
    expect(r).toMatchObject({ users: 123, totalEngagement: 17, approximate: false });
    const maxLimit = Math.max(...db.listDocuments.mock.calls.map((c: any[]) => {
      const q = c[2].find((x: string) => x.includes('"limit"'));
      return q ? JSON.parse(q).values[0] : 0;
    }));
    expect(maxLimit).toBeLessThanOrEqual(10);
  });
});
