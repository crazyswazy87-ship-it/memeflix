import { Link } from "react-router-dom";

const NotFound = () => {
  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-black w-screen flex flex-col items-center justify-center px-6 text-center">
      <div className="w-full max-w-2xl">
        <h1 className="text-5xl md:text-6xl font-light text-gray-500">
          Uh oh!
        </h1>

        <p className="mt-6 text-lg md:text-xl text-gray-500">
          Something went wrong at our end.
        </p>

        <p className="text-lg md:text-xl text-gray-500">
          Don't worry, it's not you — it's us. Sorry about that.
        </p>

        <img
          src="/assetss/images/uhoh.png"
          alt="Something went wrong"
          className="mx-auto mt-10 w-full max-w-xl"
        />

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-full border border-gray-700 bg-black px-6 py-3 text-white transition hover:bg-gray-900"
          >
            Try Again
          </button>

          <Link
            to="/support"
            className="rounded-full border border-gray-700 bg-black px-6 py-3 text-white transition hover:bg-gray-900"
          >
            Report an Issue
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
