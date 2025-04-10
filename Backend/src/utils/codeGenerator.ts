/**
 * Generates a random alphanumeric string of specified length
 * @param length The length of the code to generate, defaults to 6
 * @returns A random alphanumeric string
 */
export const generateVerificationCode = (length: number = 6): string => {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";

  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * chars.length);
    result += chars.charAt(randomIndex);
  }

  return result;
};
