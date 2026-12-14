import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { useUserContext } from "@/constants/context/AuthContext";
import {
  useCreatePostComment,
  useGetPostComments,
} from "@/lib/react-query/queriesAndMutations";
import Loader from "./Loader";

type CommentsProps = {
  postId: string;
};

const Comments = ({ postId }: CommentsProps) => {
  const { user } = useUserContext();
  const { data, isPending, isError } = useGetPostComments(postId);
  const { mutateAsync: createComment, isPending: isSubmitting } =
    useCreatePostComment();
  const [text, setText] = useState("");
  const comments = data?.documents ?? [];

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
        userId: user.profileId,
        username: user.username,
        imageUrl: user.imageUrl,
        text: cleanText,
      });
      setText("");
    } catch {
      // The mutation displays the failure toast.
    }
  };

  return (
    <section className="flex flex-col gap-4" aria-label="Post comments">
      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <label className="sr-only" htmlFor={`comment-${postId}`}>
          Write a comment
        </label>
        <textarea
          id={`comment-${postId}`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={2000}
          rows={2}
          placeholder={user.id ? "Write a comment…" : "Sign in to comment"}
          disabled={!user.id || isSubmitting}
          className="min-h-12 flex-1 resize-y rounded-xl border border-dark-4 bg-dark-3 p-3 text-sm text-white placeholder:text-light-4"
        />
        <button
          type="submit"
          disabled={!user.id || !text.trim() || isSubmitting}
          className="rounded-xl bg-primary-500 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? "Posting…" : "Post"}
        </button>
      </form>

      {isPending ? (
        <Loader />
      ) : isError ? (
        <p className="text-sm text-light-4" role="status">
          Comments couldn’t load. Try again in a moment.
        </p>
      ) : comments.length === 0 ? (
        <p className="text-sm text-light-4">Be the first to comment.</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {comments.map((comment) => (
            <li key={comment.$id} className="flex items-start gap-3">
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
                  <time
                    dateTime={comment.$createdAt}
                    className="text-xs text-light-4"
                  >
                    {new Date(comment.$createdAt).toLocaleString()}
                  </time>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm text-light-2">
                  {comment.text}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

export default Comments;
