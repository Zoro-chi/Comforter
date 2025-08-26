import type { Voice } from "expo-speech";

// Function to get language code from locale (e.g., "en-US" -> "en")
function getLanguageCode(locale: string): string {
  return locale.split("-")[0].toLowerCase();
}

// Function to determine if a voice is likely male or female based on name
function getVoiceGender(voiceName: string): "male" | "female" | "unknown" {
  const name = voiceName.toLowerCase();

  // Common male voice names
  const malePatterns = [
    "alex",
    "tom",
    "daniel",
    "aaron",
    "arthur",
    "albert",
    "matthew",
  ];

  // Common female voice names
  const femalePatterns = [
    "samantha",
    "victoria",
    "susan",
    "kate",
    "allison",
    "ava",
    "karen",
    "zoe",
  ];

  if (malePatterns.some((pattern) => name.includes(pattern))) {
    return "male";
  }
  if (femalePatterns.some((pattern) => name.includes(pattern))) {
    return "female";
  }

  return "unknown";
}

// Function to check if a voice is high quality English voice
function isHighQualityEnglishVoice(voice: Voice): boolean {
  const languageCode = getLanguageCode(voice.language);

  // Only consider English voices
  if (languageCode !== "en") {
    return false;
  }

  const voiceName = voice.name.toLowerCase();

  // Premium voice names
  const premiumVoices = [
    "daniel",
    "alex",
    "aaron",
    "matthew",
    "tom",
    "arthur",
    "samantha",
    "victoria",
    "susan",
    "kate",
    "allison",
    "ava",
  ];

  if (premiumVoices.some((name) => voiceName.includes(name))) {
    return true;
  }

  // Check for premium voice indicators
  const premiumIndicators = ["enhanced", "premium", "neural", "wavenet"];
  return premiumIndicators.some((indicator) => voiceName.includes(indicator));
}

// Main function to filter voices - returns only the best English male and female voices
export function filterToTopVoices(voices: Voice[]): Voice[] {
  console.log(
    `[VoiceFilter] Filtering ${voices.length} total voices for English only...`
  );

  // Filter to only English voices first
  const englishVoices = voices.filter((voice) => {
    const languageCode = getLanguageCode(voice.language);
    return languageCode === "en";
  });

  console.log(`[VoiceFilter] Found ${englishVoices.length} English voices`);

  const maleVoices: Voice[] = [];
  const femaleVoices: Voice[] = [];

  // Categorize voices by gender
  englishVoices.forEach((voice) => {
    const gender = getVoiceGender(voice.name);
    if (gender === "male") {
      maleVoices.push(voice);
    } else if (gender === "female") {
      femaleVoices.push(voice);
    } else {
      // For unknown gender, add to both to ensure we don't miss good voices
      maleVoices.push(voice);
      femaleVoices.push(voice);
    }
  });

  const result: Voice[] = [];

  // Get the best male voice
  if (maleVoices.length > 0) {
    const sortedMaleVoices = maleVoices.sort((a, b) => {
      const aIsHQ = isHighQualityEnglishVoice(a);
      const bIsHQ = isHighQualityEnglishVoice(b);

      if (aIsHQ && !bIsHQ) return -1;
      if (!aIsHQ && bIsHQ) return 1;

      return a.name.localeCompare(b.name);
    });

    const bestMaleVoice = sortedMaleVoices[0];
    console.log(`[VoiceFilter] Best male voice: ${bestMaleVoice.name}`);
    result.push(bestMaleVoice);
  }

  // Get the best female voice
  if (femaleVoices.length > 0) {
    const sortedFemaleVoices = femaleVoices.sort((a, b) => {
      const aIsHQ = isHighQualityEnglishVoice(a);
      const bIsHQ = isHighQualityEnglishVoice(b);

      if (aIsHQ && !bIsHQ) return -1;
      if (!aIsHQ && bIsHQ) return 1;

      return a.name.localeCompare(b.name);
    });

    const bestFemaleVoice = sortedFemaleVoices[0];
    console.log(`[VoiceFilter] Best female voice: ${bestFemaleVoice.name}`);

    // Avoid duplicates if unknown gender was added to both
    if (
      !result.some(
        (v) =>
          v.name === bestFemaleVoice.name &&
          v.language === bestFemaleVoice.language
      )
    ) {
      result.push(bestFemaleVoice);
    }
  }

  console.log(
    `[VoiceFilter] Filtered to ${result.length} premium English voices`
  );
  return result;
}

// Function to get simplified display name for voices (Male Voice / Female Voice)
export function getVoiceDisplayName(voice: Voice): string {
  const gender = getVoiceGender(voice.name);
  const isHQ = isHighQualityEnglishVoice(voice);

  let qualityIcon = isHQ ? " ⭐" : "";

  if (gender === "male") {
    return `Male Voice${qualityIcon}`;
  } else if (gender === "female") {
    return `Female Voice${qualityIcon}`;
  }

  return `${voice.name}${qualityIcon}`;
}

// Function to get the best voices for simple selection (one male, one female)
export function getBestVoicesForSelection(voices: Voice[]): {
  male: Voice | null;
  female: Voice | null;
} {
  const filteredVoices = filterToTopVoices(voices);

  let maleVoice: Voice | null = null;
  let femaleVoice: Voice | null = null;

  filteredVoices.forEach((voice) => {
    const gender = getVoiceGender(voice.name);
    if (gender === "male" && !maleVoice) {
      maleVoice = voice;
    } else if (gender === "female" && !femaleVoice) {
      femaleVoice = voice;
    }
  });

  return { male: maleVoice, female: femaleVoice };
}

// Debug function to analyze all available voices (useful for development)
export function analyzeVoices(voices: Voice[]): void {
  console.log("=== ENGLISH VOICE ANALYSIS ===");

  const englishVoices = voices.filter((voice) => {
    const langCode = getLanguageCode(voice.language);
    return langCode === "en";
  });

  console.log(`Found ${englishVoices.length} English voices:`);

  englishVoices.forEach((voice) => {
    const gender = getVoiceGender(voice.name);
    const isHQ = isHighQualityEnglishVoice(voice);
    console.log(
      `  ${voice.name} | ${gender} | HQ: ${isHQ} | Lang: ${voice.language}`
    );
  });

  const bestVoices = getBestVoicesForSelection(voices);
  console.log("Recommended voices:");
  console.log(`  Male: ${bestVoices.male?.name || "None found"}`);
  console.log(`  Female: ${bestVoices.female?.name || "None found"}`);

  console.log("=== END ANALYSIS ===");
}
