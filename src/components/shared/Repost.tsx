import { useGetPostById } from "@/lib/react-query/queriesAndMutations";
import { Link, useParams } from "react-router-dom";
import Loader from "@/components/shared/Loader";
import { PromptInput } from "../ui/PromptInput";

const Repost = () => {
  const { id } = useParams<{ id: string }>();
  const { data: post, isPending } = useGetPostById(id || "");

  if (isPending) return <Loader />;

  if (!post) {
    return (
      <div className="repost-sec">
        <div className="common-container">
          <p>Post not found.</p>
          <Link to="/blockseven" className="brandd">
            FROM BLOCK SEVEN
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="repost-sec">
      <div className="common-container">
        <div className="publish-des">
          <img
            src="/assetss/icons/add-post.svg"
            width={36}
            height={36}
            alt="Reuse media"
          />

          <h2 className="h3-bold md:h2-bold text-left w-full mb-3">
            Reuse Media
          </h2>
        </div>

        <PromptInput
          defaultValue={post.caption}
          defaultAura={post.aura ?? ""}
          initialVisibility={post.visibility ?? "Everyone"}
          initialImageUrl={post.imageUrl ?? ""}
          initialImageId={post.imageId ?? ""}
          initialVideoId={post.videoId ?? ""}
          initialPostType={post.postType ?? (
            post.videoId ? "video" : post.imageId ? "image" : "text"
          )}
          originalPostId={post.$id}
        />

        <Link to="/blockseven" className="brandd">
          FROM BLOCK SEVEN
        </Link>
      </div>
    </div>
  );
};

export default Repost;