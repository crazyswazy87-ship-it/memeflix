import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { useUserContext } from "@/constants/context/AuthContext";
import {
  useCreatePostComment,
  useGetPostComments,
  useReactToComment,
} from "@/lib/react-query/queriesAndMutations";
import type { CommentReaction, CommentSort, PostComment } from "@/lib/appwrite/api";
import { useCommentsRealtime } from "@/hooks/useCommentsRealtime";
import Loader from "./Loader";

type CommentsProps = {
  postId: string;
  isOpen: boolean;
};

type CommentNode = PostComment & { replies: CommentNode[] };

const REACTIONS: Array<{
  id: CommentReaction;
  label: string;
  field: keyof PostComment;
}> = [
  { id: "helpful", label: "Helpful", field: "helpfulCount" },
  { id: "funny", label: "Funny", field: "funnyCount" },
  { id: "educational", label: "Educational", field: "educationalCount" },
  { id: "darkHumour", label: "Dark Humour", field: "darkHumourCount" },
  { id: "dadJokes", label: "Dad Jokes", field: "dadJokesCount" },
];

function makeThread(comments: PostComment[]): CommentNode[] {
  const nodes = new Map<string, CommentNode>();
  comments.forEach((comment) => nodes.set(comment.$id, { ...comment, replies: [] }));
  const roots: CommentNode[] = [];

  nodes.forEach((node) => {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.replies.push(node);
    else roots.push(node);
  });

  return roots;
}

function CommentThreadItem({
  comment,
  depth,
  userId,
  reacting,
  onReply,
  onReact,
}: {
  comment: CommentNode;
  depth: number;
  userId?: string;
  reacting: boolean;
  onReply: (comment: PostComment) => void;
  onReact: (commentId: string, reaction: CommentReaction) => void;
}) {
  return (
    <li className="flex flex-col gap-3">
      <article
        className="flex items-start gap-3"
        style={{ marginLeft: Math.min(depth, 4) * 16 }}
      >
        <Link
          to={`/profile/${comment.userId}`}
          aria-label={`View ${comment.username}'s profile`}
          className="shrink-0"
        >
          <img
            src={comment.imageUrl || "/assetss/icons/profile-placeholder.svg"}
            alt=""
            className="h-9 w-9 rounded-full object-cover"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <Link
              to={`/profile/${comment.userId}`}
              className="text-sm font-semibold text-white"
            >
              @{comment.username || "user"}
            </Link>
            <time dateTime={comment.$createdAt} className="text-xs text-light-4">
              {new Date(comment.$createdAt).toLocaleString()}
            </time>
          </div>
          <p className="whitespace-pre-wrap break-words text-sm text-light-2">
            {comment.text}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {REACTIONS.map(({ id, label, field }) => (
              <button
                key={id}
                type="button"
                disabled={!userId || reacting}
                aria-pressed={comment.myReaction === id}
                onClick={() => onReact(comment.$id, id)}
                className="rounded-full border border-dark-4 px-2 py-1 text-xs text-light-2 aria-pressed:border-primary-500 aria-pressed:text-white disabled:opacity-50"
              >
                {label} {Number(comment[field] ?? 0)}
              </button>
            ))}
            {userId && (
              <button
                type="button"
                onClick={() => onReply(comment)}
                className="px-2 py-1 text-xs font-semibold text-light-2"
              >
                Reply
              </button>
            )}
          </div>
        </div>
      </article>
      {comment.replies.length > 0 && (
        <ol className="flex flex-col gap-4">
          {comment.replies.map((reply) => (
            <CommentThreadItem
              key={reply.$id}
              comment={reply}
              depth={depth + 1}
              userId={userId}
              reacting={reacting}
              onReply={onReply}
              onReact={onReact}
            />
          ))}
        </ol>
      )}
    </li>
  );
}

const Comments = ({ postId, isOpen }: CommentsProps) => {
  const { user } = useUserContext();
  const [sort, setSort] = useState<CommentSort>("first");
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const { data, isPending, isError, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useGetPostComments(postId, sort, user.profileId, isOpen);
  const { mutateAsync: createComment, isPending: isSubmitting } =
    useCreatePostComment();
  const { mutate: react, isPending: isReacting } = useReactToComment();

  useCommentsRealtime(postId, isOpen);

  const threads = useMemo(
    () => makeThread((data?.pages.flatMap((page) => page.documents ?? []) ?? []) as PostComment[]),
    [data?.pages]
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanText = text.trim();

    if (!cleanText) return;
    if (!user.profileId) {
      toast.error("Your profile is still loading. Please try again.");
      return;
    }

    try {
      await createComment({
        postId,
        parentId: replyTo?.$id,
        userId: user.profileId,
        username: user.username,
        imageUrl: user.imageUrl,
        text: cleanText,
      });
      setText("");
      setReplyTo(null);
    } catch {
      // The mutation displays the failure toast.
    }
  };

  const handleReaction = (commentId: string, reaction: CommentReaction) => {
    if (!user.profileId) {
      toast.error("Sign in to react to comments.");
      return;
    }
    react({ commentId, userId: user.profileId, reaction });
  };

  return (
    <section className="flex flex-col gap-4" aria-label="Post comments">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-white">Conversation</p>
        <label className="flex items-center gap-2 text-xs text-light-4">
          Sort
          <select
            aria-label="Sort comments"
            className="rounded-lg border border-dark-4 bg-dark-3 px-2 py-1 text-white"
            value={sort}
            onChange={(event) => setSort(event.target.value as CommentSort)}
          >
            <option value="first">First to Comment</option>
            <option value="topLiked">Top Liked</option>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
        </label>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        {replyTo && (
          <div className="flex items-center justify-between text-xs text-light-4">
            <span>Replying to @{replyTo.username}</span>
            <button type="button" onClick={() => setReplyTo(null)}>Cancel reply</button>
          </div>
        )}
        <label className="sr-only" htmlFor={`comment-${postId}`}>
          Write a comment
        </label>
        <textarea
          id={`comment-${postId}`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={2000}
          rows={2}
          placeholder={user.id ? (replyTo ? "Write a reply…" : "Write a comment…") : "Sign in to comment"}
          disabled={!user.id || isSubmitting}
          className="min-h-12 w-full resize-y rounded-xl border border-dark-4 bg-dark-3 p-3 text-sm text-white placeholder:text-light-4"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!user.id || !text.trim() || isSubmitting}
            className="rounded-xl bg-primary-500 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? "Posting…" : replyTo ? "Reply" : "Post"}
          </button>
        </div>
      </form>

      {isPending ? (
        <Loader />
      ) : isError ? (
        <p className="text-sm text-light-4" role="status">
          Comments couldn’t load. Try again in a moment.
        </p>
      ) : threads.length === 0 ? (
        <p className="text-sm text-light-4">Be the first to comment.</p>
      ) : (
        <ol className="flex flex-col gap-5">
          {threads.map((comment) => (
            <CommentThreadItem
              key={comment.$id}
              comment={comment}
              depth={0}
              userId={user.profileId}
              reacting={isReacting}
              onReply={setReplyTo}
              onReact={handleReaction}
            />
          ))}
        </ol>
      )}
      {hasNextPage && (
        <button
          type="button"
          onClick={() => void fetchNextPage()}
          disabled={isFetchingNextPage}
          className="self-center rounded-lg border border-dark-4 px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {isFetchingNextPage ? "Loading…" : "Load more comments"}
        </button>
      )}
    </section>
  );
};

export default Comments;
