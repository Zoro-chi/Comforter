export interface VideoMetadata {
  videoId?: string;
  title: string;
  url: string;
  thumbnail?: string;
  channelTitle?: string;
  channelThumbnail?: string;
  description?: string;
}

export interface PublicDevotionalDTO {
  id: string;
  date: string;
  title: string;
  devotionalText: string;
  anchorVerse?: string;
  dailyTheme?: string;
  openingPrayer?: string;
  closingPrayer?: string;
  reflectionQuestions?: string[];
  actionStep?: string;
  scriptureReferences?: string[];
  prayerPoints?: string[];
  nextSuggestedReading?: string[];
  video?: VideoMetadata;
  videoS3Key?: string; // S3 key for video background
  videoUrl?: string; // Presigned URL for video access
  specialDay?: string;
  theme?: string;
  estimatedReadingTime?: number;
  generationTimestamp?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreatePublicDevotionalDTO {
  date: string;
  title: string;
  devotionalText: string;
  anchorVerse?: string;
  dailyTheme?: string;
  openingPrayer?: string;
  closingPrayer?: string;
  reflectionQuestions?: string[];
  actionStep?: string;
  scriptureReferences?: string[];
  prayerPoints?: string[];
  nextSuggestedReading?: string[];
  video?: VideoMetadata;
  videoS3Key?: string; // S3 key for video background
  specialDay?: string;
  theme?: string;
  estimatedReadingTime?: number;
  generationTimestamp?: Date;
}
