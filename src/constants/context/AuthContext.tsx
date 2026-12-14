import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";

import {
  getCurrentUser,
  getUserFromDB,
} from "@/lib/appwrite/api";

import type {
  IContextType,
  IUser,
} from "@/types";

export const INITIAL_USER: IUser = {
  id: "",
  name: "",
  email: "",
  username: "",
  imageUrl: "",
  bio: "",
  isVerified: false,
  isMods: false,
  isAdmin: false,
};

const INITIAL_STATE: IContextType = {
  user: INITIAL_USER,
  isAuthenticated: false,
  isVerified: false,
  isLoading: true,
  setUser: () => {},
  setIsAuthenticated: () => {},
  checkAuthUser: async () => false,
};

const AuthContext =
  createContext<IContextType>(INITIAL_STATE);

const AuthProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [user, setUser] =
    useState<IUser>(INITIAL_USER);

  const [isLoading, setIsLoading] =
    useState(true);

  const [isAuthenticated, setIsAuthenticated] =
    useState(false);

  const checkAuthUser = useCallback(async () => {
    console.log("[AUTH] Checking current Appwrite session...");

    try {
      setIsLoading(true);

      const currentAccount = await getCurrentUser();

      console.log(
        "[AUTH] Current account:",
        currentAccount
      );

      if (!currentAccount) {
        setUser(INITIAL_USER);
        setIsAuthenticated(false);

        return false;
      }

      let userDoc = null;

      try {
        userDoc = await getUserFromDB(
          currentAccount.$id
        );

        console.log(
          "[AUTH] User document:",
          userDoc
        );
      } catch (dbError) {
        console.warn(
          "[AUTH] Could not load user document:",
          dbError
        );

        // The Appwrite account exists, so don't
        // destroy authentication just because the
        // profile document isn't available yet.
        userDoc = null;
      }

      const authenticatedUser: IUser = {
        // Keep this as the Appwrite AUTH account ID.
        id: currentAccount.$id,

        // This is the Appwrite PROFILE DOCUMENT ID.
        profileId: userDoc?.$id ?? "",

        name: userDoc?.name ?? currentAccount.name ?? "",
        email: userDoc?.email ?? currentAccount.email ?? "",
        username: userDoc?.username ?? "",
        imageUrl: userDoc?.imageUrl ?? "",
        bio: userDoc?.bio ?? "",
        isVerified: userDoc?.isVerified ?? false,
        isMods: userDoc?.isMods ?? false,
        isAdmin: userDoc?.isAdmin ?? false,
      };

      setUser(authenticatedUser);
      setIsAuthenticated(true);

      console.log(
        "[AUTH] Authenticated user:",
        authenticatedUser
      );

      return true;

    } catch (error) {
      console.error(
        "[AUTH] CHECK AUTH ERROR:",
        error
      );

      setUser(INITIAL_USER);
      setIsAuthenticated(false);

      return false;

    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuthUser();
  }, [checkAuthUser]);

  const value: IContextType = {
    user,
    setUser,
    isAuthenticated,
    setIsAuthenticated,
    isLoading,
    isVerified: user.isVerified,
    checkAuthUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;

export const useUserContext = () =>
  useContext(AuthContext);