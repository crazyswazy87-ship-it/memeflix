import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import Loader from "@/components/shared/Loader";
import { useUserContext } from "@/constants/context/AuthContext";

import bloco from "../../../public/assetss/images/block-7.png";

const AuthLoading = () => {
  const {
    isLoading,
    isAuthenticated,
  } = useUserContext();

  const navigate = useNavigate();

  useEffect(() => {
    // Wait for AuthProvider's initial authentication check.
    if (isLoading) return;

    if (isAuthenticated) {
      navigate("/home", {
        replace: true,
      });
    } else {
      navigate("/sign-in", {
        replace: true,
      });
    }
  }, [isLoading, isAuthenticated, navigate]);

  return (
    <div className="block-saba">
      <img
        src={bloco}
        className="w-100 h-100 animate-pulse"
        alt="Block Seven"
      />

      <Loader />

      <p className="brandd">
        A BLOCK SEVEN CREATION
      </p>
    </div>
  );
};

export default AuthLoading;