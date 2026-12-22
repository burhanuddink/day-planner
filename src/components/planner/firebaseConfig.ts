/**
 * The Firebase web config for live sync. These values are not secret (every
 * Firebase web app ships them to the browser); the security rules are what
 * keep each account's planner private. Empty = sync is off.
 */
export const FIREBASE_CONFIG: null | { apiKey: string; authDomain: string; projectId: string; appId: string; storageBucket?: string; messagingSenderId?: string } = null;
