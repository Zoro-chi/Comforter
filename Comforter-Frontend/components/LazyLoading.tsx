import React, { Suspense, lazy } from "react";
import { Platform } from "react-native";
import { View, ActivityIndicator } from "react-native";

// Lazy loading wrapper that only works on web
// Addresses the 376KB unused JavaScript issue from Lighthouse audit

interface LazyComponentProps {
  fallback?: React.ComponentType;
  children: React.ReactNode;
}

const DefaultFallback = () => (
  <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
    <ActivityIndicator size="large" color="#4F46E5" />
  </View>
);

export const LazyWrapper: React.FC<LazyComponentProps> = ({
  fallback: Fallback = DefaultFallback,
  children,
}) => {
  if (Platform.OS !== "web") {
    return <>{children}</>;
  }

  return <Suspense fallback={<Fallback />}>{children}</Suspense>;
};

// Lazy loaded components for route-based code splitting
export const LazyHomeScreen = lazy(() =>
  import("../app/(tabs)/index").then((module) => ({ default: module.default }))
);

export const LazyDiscoverScreen = lazy(() =>
  import("../app/(tabs)/discover").then((module) => ({
    default: module.default,
  }))
);

export const LazyScriptureScreen = lazy(() =>
  import("../app/(tabs)/scripture").then((module) => ({
    default: module.default,
  }))
);

export const LazyChatScreen = lazy(() =>
  import("../app/(tabs)/chat").then((module) => ({ default: module.default }))
);

export const LazyPrayersScreen = lazy(() =>
  import("../app/prayers").then((module) => ({ default: module.default }))
);

export const LazySettingsScreen = lazy(() =>
  import("../app/settings").then((module) => ({ default: module.default }))
);

// Lazy load heavy components that aren't immediately visible
export const LazyVideoPlayer = lazy(() =>
  import("expo-video").then((module) => ({ default: module.VideoView }))
);

// HOC for lazy loading any component
export function withLazyLoading<P extends object>(
  importFunc: () => Promise<{ default: React.ComponentType<P> }>,
  fallback?: React.ComponentType
) {
  if (Platform.OS !== "web") {
    // On native platforms, return the component directly without lazy loading
    return React.lazy(importFunc);
  }

  const LazyComponent = lazy(importFunc);

  return React.forwardRef<any, P>((props, ref) => (
    <LazyWrapper fallback={fallback}>
      <LazyComponent {...props} ref={ref} />
    </LazyWrapper>
  ));
}

// Bundle splitting utilities
export const createLazyRoute = (routeImport: () => Promise<any>) => {
  if (Platform.OS !== "web") {
    return routeImport;
  }

  return lazy(routeImport);
};

// Preload function for critical routes
export const preloadRoute = (routeImport: () => Promise<any>) => {
  if (Platform.OS === "web") {
    // Preload the route on web for better performance
    routeImport().catch(() => {
      // Ignore preload errors
    });
  }
};

export default LazyWrapper;
