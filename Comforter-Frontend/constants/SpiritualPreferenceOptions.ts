// Preference options for use in PreferencesScreen, matching onboarding
export const SPIRITUAL_TRADITIONS = [
  {
    value: "christian",
    label: "Christian",
    icon: "✝️",
    description: "Biblical foundation and Christian teachings",
  },
  {
    value: "catholic",
    label: "Catholic",
    icon: "⛪",
    description: "Catholic traditions and teachings",
  },
  {
    value: "protestant",
    label: "Protestant",
    icon: "📖",
    description: "Protestant denominations and scripture focus",
  },
  {
    value: "orthodox",
    label: "Orthodox",
    icon: "☦️",
    description: "Eastern Orthodox traditions",
  },
  {
    value: "nondenominational",
    label: "Non-denominational",
    icon: "🌍",
    description: "General Christian faith without specific denomination",
  },
  {
    value: "spiritual",
    label: "Spiritual (Non-religious)",
    icon: "✨",
    description: "Spiritual guidance without religious framework",
  },
];

export const SCRIPTURE_PREFERENCES = [
  {
    value: "asv",
    label: "ASV",
    description: "American Standard Version (older, literal)",
  },
  {
    value: "bsb",
    label: "BSB",
    description: "BSB (modern; similar to ESV/NASB)",
  },
  { value: "kjv", label: "KJV", description: "King James Version" },
  // Optional extras that are similar/nearby:
  {
    value: "esv",
    label: "ESV",
    description: "English Standard Version (modern literal)",
  },
  {
    value: "nasb",
    label: "NASB",
    description: "New American Standard Bible (very literal)",
  },
  {
    value: "niv",
    label: "NIV",
    description: "New International Version (modern, readable)",
  },
];

export const COMMUNICATION_STYLES = [
  {
    value: "formal",
    label: "Formal & Traditional",
    icon: "📜",
    description: "Traditional, reverent language",
  },
  {
    value: "conversational",
    label: "Conversational",
    icon: "💬",
    description: "Friendly, everyday language",
  },
  {
    value: "gentle",
    label: "Gentle & Nurturing",
    icon: "🤗",
    description: "Soft, comforting approach",
  },
];

export const SPIRITUAL_INTERESTS = [
  { value: "scripture", label: "Scripture Study", icon: "📖" },
  { value: "devotionals", label: "Daily Devotionals", icon: "🕊️" },
  { value: "prayer", label: "Prayer Support", icon: "🙏" },
  { value: "community", label: "Community Connection", icon: "👥" },
  { value: "growth", label: "Personal Growth", icon: "🌱" },
  { value: "comfort", label: "Comfort & Peace", icon: "💙" },
];

export const CONTENT_FOCUS_OPTIONS = [
  { value: "encouragement", label: "Encouragement" },
  { value: "teaching", label: "Teaching" },
  { value: "reflection", label: "Reflection" },
  { value: "prayer", label: "Prayer" },
  { value: "worship", label: "Worship" },
];
