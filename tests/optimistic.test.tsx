import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/lib/appwrite/config", () => ({
  appwriteConfig: {}, databases: {}, client: {}, storage: {}, account: {}, avatars: {},
}));

const api = vi.hoisted(() => ({
  likePost: vi.fn(),
  savePost: vi.fn(),
  deleteSavedPost: vi.fn(),
  followUser: vi.fn(),
  unfollowUser: vi.fn(),
  loadMyPostState: vi.fn(),
  loadFollowState: vi.fn(),
}));

vi.mock("@/lib/appwrite/api", () => ({
  ...api,
  EMPTY_POST_STATE: { likeId: null, emoji: null, saveId: null },
  POST_SELECT: ["*"],
}));
vi.mock("../src/lib/appwrite/api", () => ({
  ...api,
  EMPTY_POST_STATE: { likeId: null, emoji: null, saveId: null },
  POST_SELECT: ["*"],
}));

import {
  useLikePost, useSavePost, useUnfollowUser, useFollowUser,
} from "../src/lib/react-query/queriesAndMutations";
import { QUERY_KEYS } from "../src/lib/react-query/queryKeys";

const USER = "u1";
const POST = "p1";
const feedKey = [QUERY_KEYS.GET_RECENT_POSTS];
const stateKey = [QUERY_KEYS.MY_POST_STATE, USER, POST];

function setup(initialState: object, likesCount = 5) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  qc.setQueryData(feedKey, {
    pages: [{ documents: [{ $id: POST, likesCount, savesCount: 2 }], nextCursor: null }],
    pageParams: [null],
  });
  qc.setQueryData(stateKey, initialState);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  const count = () => (qc.getQueryData<any>(feedKey).pages[0].documents[0].likesCount as number);
  const saves = () => (qc.getQueryData<any>(feedKey).pages[0].documents[0].savesCount as number);
  return { qc, wrapper, count, saves };
}

beforeEach(() => vi.clearAllMocks());

describe("useLikePost", () => {
  it("new reaction: +1 instantly, API gets 'no existing like', snaps to server count", async () => {
    api.likePost.mockResolvedValue({ action: "created", likeId: "L1", emoji: "e1", likesCount: 6 });
    const { wrapper, count, qc } = setup({ likeId: null, emoji: null, saveId: null });
    const { result } = renderHook(() => useLikePost(), { wrapper });

    act(() => result.current.mutate({ postId: POST, userId: USER, emoji: "e1" }));
    await waitFor(() => expect(count()).toBe(6)); // optimistic 6 then server 6
    expect(api.likePost).toHaveBeenCalledWith(expect.objectContaining({ existingLikeId: null, existingEmoji: null }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(qc.getQueryData<any>(stateKey).likeId).toBe("L1");
  });

  it("REGRESSION: same emoji again must be an UNLIKE (API sees the real like id, not the optimistic null)", async () => {
    api.likePost.mockResolvedValue({ action: "removed", likeId: null, emoji: null, likesCount: 4 });
    const { wrapper, count } = setup({ likeId: "L1", emoji: "e1", saveId: null });
    const { result } = renderHook(() => useLikePost(), { wrapper });

    act(() => result.current.mutate({ postId: POST, userId: USER, emoji: "e1" }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.likePost).toHaveBeenCalledWith(expect.objectContaining({ existingLikeId: "L1", existingEmoji: "e1" }));
    expect(count()).toBe(4);
  });

  it("changing emoji does not touch the counter", async () => {
    api.likePost.mockResolvedValue({ action: "changed", likeId: "L1", emoji: "e2", likesCount: null });
    const { wrapper, count } = setup({ likeId: "L1", emoji: "e1", saveId: null });
    const { result } = renderHook(() => useLikePost(), { wrapper });
    act(() => result.current.mutate({ postId: POST, userId: USER, emoji: "e2" }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(count()).toBe(5);
  });

  it("failure rolls back both the counter and my state", async () => {
    api.likePost.mockRejectedValue(new Error("network"));
    const { wrapper, count, qc } = setup({ likeId: null, emoji: null, saveId: null });
    const { result } = renderHook(() => useLikePost(), { wrapper });
    act(() => result.current.mutate({ postId: POST, userId: USER, emoji: "e1" }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(count()).toBe(5);
    expect(qc.getQueryData<any>(stateKey)).toEqual({ likeId: null, emoji: null, saveId: null });
  });
});

describe("useSavePost", () => {
  it("+1 instantly, rolls back on error", async () => {
    api.savePost.mockRejectedValue(new Error("403"));
    const { wrapper, saves, qc } = setup({ likeId: null, emoji: null, saveId: null });
    const { result } = renderHook(() => useSavePost(), { wrapper });
    act(() => result.current.mutate({ postId: POST, userId: USER }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(saves()).toBe(2);
    expect(qc.getQueryData<any>(stateKey).saveId).toBeNull();
  });
});

describe("follow / unfollow", () => {
  it("unfollow passes the real follow document id (no lookup read)", async () => {
    api.unfollowUser.mockResolvedValue(true);
    const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    qc.setQueryData([QUERY_KEYS.CHECK_IS_FOLLOWING, "a", "b"], "F9");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useUnfollowUser(), { wrapper });
    act(() => result.current.mutate({ followerId: "a", followingId: "b" }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.unfollowUser).toHaveBeenCalledWith("a", "b", "F9");
    expect(qc.getQueryData([QUERY_KEYS.CHECK_IS_FOLLOWING, "a", "b"])).toBeNull();
  });

  it("follow failure rolls back to not-following", async () => {
    api.followUser.mockRejectedValue(new Error("boom"));
    const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    qc.setQueryData([QUERY_KEYS.CHECK_IS_FOLLOWING, "a", "b"], null);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useFollowUser(), { wrapper });
    act(() => result.current.mutate({ followerId: "a", followingId: "b" }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(qc.getQueryData([QUERY_KEYS.CHECK_IS_FOLLOWING, "a", "b"])).toBeNull();
  });
});
