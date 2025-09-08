// Authentication Services
export { authApiService } from "./authApiService";
export type { User, UpdateUserPreferences } from "./authApiService";

// User Management Services
export { userService } from "./userService";
export type { UpdatePreferencesData } from "./userService";

// Bookmark Management Services
export { bookmarkService } from "./bookmarkService";
export type {
  Bookmark,
  CreateBookmarkData,
  UpdateBookmarkData,
} from "./bookmarkService";

// AI Services
export { aiService } from "./aiService";
export type {
  ScriptureSearchRequest,
  ChatRequest,
  DevotionalRequest,
  PrayerRequest,
  CommentaryRequest,
  StudyGuideRequest,
  OrchestrationRequest,
} from "./aiService";

// Media Services
export { imageService } from "./imageService";
export type {
  ImageSelectResponse,
  ImagePresignResponse,
  CardBackgroundImage,
} from "./imageService";

export { videoService } from "./videoService";
export type { VideoPresignResponse } from "./videoService";

// Google Auth Services
export { GoogleAuthService } from "./googleAuthService";

// Anonymous Services
export {
  saveAnonymousUserId,
  loadAnonymousUserId,
  saveAnonymousPreferences,
  loadAnonymousPreferences,
  clearAnonymousData,
} from "./anonymousService";
