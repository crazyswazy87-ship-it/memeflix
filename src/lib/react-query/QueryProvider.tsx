import { useMemo, type ReactNode } from "react";
import { useUserContext } from "@/constants/context/AuthContext";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import {
  CACHE_BUSTER,
  ONE_DAY,
  createUserPersister,
  queryClient,
  shouldPersistQuery,
} from "./queryClient";

export const QueryProvider = ({ children }: { children: ReactNode }) => {
  const { user, isAuthenticated } = useUserContext();
  const persister = useMemo(
    () => createUserPersister(isAuthenticated && user?.id ? user.id : "anonymous"),
    [isAuthenticated, user?.id],
  );

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: ONE_DAY,
        buster: CACHE_BUSTER,
        dehydrateOptions: {
          shouldDehydrateQuery: (query) =>
            isAuthenticated &&
            query.state.status === "success" &&
            shouldPersistQuery(query.queryKey),
        },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
};
