import { PromptInput } from "@/components/ui/PromptInput";
import { Link } from "react-router-dom";

const CreatePost = () => {
  return (
    <div className="yoyoma min-h-screen flex flex-col">
      <div className="common-conta1ner">
        <div className="publish-des">
          <img
            src="/assetss/icons/add-post-icon.png"
            width={46}
            height={46}
            alt="add"
          />

          <h2 className="h3-bold md:h2-bold text-center w-full mb-3">
            Publish Your Meme
          </h2>
        </div>

        <div className="create-prompt-wrapper">
          <PromptInput placeholder="What's on your mind?" />
        </div>
      </div>

      <Link
        to="/blockseven"
        className="brand mt-auto pb-30"
      >
        A BLOCK SEVEN CREATION
      </Link>
    </div>
  );
};

export default CreatePost;
