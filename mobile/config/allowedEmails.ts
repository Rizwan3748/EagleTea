// Allowed email addresses for authentication
// Only these emails can access the app
// Loaded from environment variable (comma-separated)
const emailsFromEnv = process.env.EXPO_PUBLIC_ALLOWED_EMAILS || '';
export const ALLOWED_EMAILS = emailsFromEnv.split(',').map(email => email.trim()).filter(Boolean);

// Check if an email is allowed
export const isEmailAllowed = (email: string): boolean => {
  const normalizedEmail = email.toLowerCase().trim();
  return ALLOWED_EMAILS.map(e => e.toLowerCase().trim()).includes(normalizedEmail);
};
