/**
 * Performance utility to disable console logs in production
 * This prevents console.log statements from blocking the main thread
 */

// Only enable console logs in development
if (!__DEV__) {
  console.log = () => {};
  console.info = () => {};
  console.warn = () => {};
  // Keep console.error for critical issues
}

export {};
