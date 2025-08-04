import sanitizeHtml from "sanitize-html";

/**
 * Sanitizes user input to remove HTML tags (XSS protection)
 */
export function sanitizeInput(input: string): string {
  return sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {},
  });
}

/**
 * Validates user input to block script tags and common SQL keywords
 */
export function isValidInput(input: string): boolean {
  const forbiddenPatterns = [
    /<script.*?>.*?<\/script>/gi,
    /\b(SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE)\b/gi,
  ];
  return !forbiddenPatterns.some((pattern) => pattern.test(input));
}
