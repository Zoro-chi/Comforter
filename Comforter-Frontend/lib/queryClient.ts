import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient } from "@tanstack/react-query";
import { persistQueryClient } from "@tanstack/react-query-persist-client";

// Create a shared QueryClient with sensible defaults for bible data
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 10, // 10 minutes instead of 5
      gcTime: 1000 * 60 * 30, // 30 minutes garbage collection time
      refetchOnMount: false, // Don't refetch on component mount
      refetchOnReconnect: false, // Don't refetch on network reconnect
    },
  },
});

// Setup persistence using a small AsyncStorage persistor.
// This avoids requiring an additional helper package.
const PERSIST_KEY = "react-query-cache";
const asyncStoragePersistor = {
  persistClient: async (client: unknown) => {
    try {
      await AsyncStorage.setItem(PERSIST_KEY, JSON.stringify(client));
    } catch (e) {
      // ignore
    }
  },
  restoreClient: async () => {
    try {
      const s = await AsyncStorage.getItem(PERSIST_KEY);
      return s ? JSON.parse(s) : undefined;
    } catch (e) {
      return undefined;
    }
  },
  removeClient: async () => {
    try {
      await AsyncStorage.removeItem(PERSIST_KEY);
    } catch (e) {
      /* ignore */
    }
  },
};

try {
  persistQueryClient({
    queryClient,
    persister: asyncStoragePersistor as any,
    maxAge: 1000 * 60 * 60 * 24,
  });
} catch (e) {
  // ignore persistence errors
}

export default queryClient;
