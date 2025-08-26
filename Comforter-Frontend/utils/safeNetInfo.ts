// Pure JavaScript network connectivity checker that works in all environments
// No native modules required - works in Expo Go, web, and native builds

import { Platform } from "react-native";

export interface NetworkState {
  type: string;
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
}

// Simple network test using fetch with a timeout
const testConnectivity = async (): Promise<boolean> => {
  try {
    // Use a reliable endpoint that supports CORS
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

    const response = await globalThis.fetch("https://httpbin.org/status/200", {
      method: "HEAD",
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    return response.ok;
  } catch (error) {
    return false;
  }
};

// Get current network state using web APIs and connectivity test
export const getNetworkState = async (): Promise<NetworkState> => {
  try {
    let isConnected: boolean | null = null;
    let isInternetReachable: boolean | null = null;

    // On web, we can use navigator.onLine
    if (Platform.OS === "web" && typeof navigator !== "undefined") {
      isConnected = navigator.onLine;
      // For web, if navigator says we're online, test actual internet connectivity
      if (isConnected) {
        isInternetReachable = await testConnectivity();
      } else {
        isInternetReachable = false;
      }
    } else {
      // For mobile platforms without native module, assume connected and test
      isInternetReachable = await testConnectivity();
      isConnected = isInternetReachable; // If we can reach internet, we're connected
    }

    return {
      type: "unknown",
      isConnected,
      isInternetReachable,
    };
  } catch (error) {
    console.warn("Failed to get network state, returning fallback:", error);
    // Return conservative fallback - assume connected
    return {
      type: "unknown",
      isConnected: true,
      isInternetReachable: true,
    };
  }
};

// Simple event listener simulation for network changes
let networkListeners: Array<(state: NetworkState) => void> = [];
let isPolling = false;
let lastKnownState: NetworkState | null = null;

const pollNetworkState = async () => {
  if (networkListeners.length === 0) {
    isPolling = false;
    return;
  }

  try {
    const currentState = await getNetworkState();

    // Only notify if state actually changed
    if (
      !lastKnownState ||
      currentState.isConnected !== lastKnownState.isConnected ||
      currentState.isInternetReachable !== lastKnownState.isInternetReachable
    ) {
      lastKnownState = currentState;
      networkListeners.forEach((listener) => {
        try {
          listener(currentState);
        } catch (error) {
          console.warn("Error in network listener:", error);
        }
      });
    }
  } catch (error) {
    console.warn("Error polling network state:", error);
  }

  // Continue polling if we still have listeners
  if (networkListeners.length > 0) {
    setTimeout(pollNetworkState, 3000); // Poll every 3 seconds
  } else {
    isPolling = false;
  }
};

export const addEventListener = (handler: (state: NetworkState) => void) => {
  networkListeners.push(handler);

  // Start polling if not already polling
  if (!isPolling) {
    isPolling = true;
    pollNetworkState();
  }

  // Return unsubscribe function
  return {
    remove: () => {
      networkListeners = networkListeners.filter(
        (listener) => listener !== handler
      );
    },
  };
};

// Default export that matches NetInfo-like API
const SafeNetInfo = {
  fetch: getNetworkState,
  addEventListener,
};

export default SafeNetInfo;
