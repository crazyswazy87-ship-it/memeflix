"use client";

import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import Loader from "@/components/shared/Loader";
import "../../styles/PromptInput.css";
import { useGetPostById } from "@/lib/react-query/queriesAndMutations";
import { PromptInput } from "@/components/ui/PromptInput";

const EditPost = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: post, isPending } = useGetPostById(id || "");

  const [caption, setCaption] = useState("");
  const [aura, setAura] = useState("");
  const [postLoaded, setPostLoaded] = useState(false);

  useEffect(() => {
    if (!post) return;

    setCaption(post.caption ?? "");
    setAura(post.aura ?? "");
    setPostLoaded(true);
  }, [post]);

  if (isPending || !post || !postLoaded) {
    return <Loader />;
  }

  return (
    <div className="flex flex-1 mt-20 pt-3 justify-center overflow-y-auto scroll-smooth">
      <div className="common-container">
        <div className="publish-des">
          <img
            src="/assetss/icons/add-post.svg"
            width={36}
            height={36}
            alt="Edit post"
          />

          <h2 className="h3-bold md:h2-bold text-left w-full mb-3">
            Edit Your Meme
          </h2>

          <p className="text-sm opacity-60">
            Refine your caption, change your Aura, and update your post.
          </p>
        </div>

        <PromptInput
          key={post.$id}
          placeholder="What's on your mind?"
          defaultValue={caption}
          defaultAura={aura}
          mode="edit"
          postId={post.$id}
          initialVisibility={post.visibility ?? "Everyone"}
        />

        <Link to="/home" className="brandd">
          CANCEL EDIT
        </Link>

        <Link to="/blockseven" className="brandd">
          FROM BLOCK SEVEN
        </Link>
      </div>
    </div>
  );
};

export default EditPost;