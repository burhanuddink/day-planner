// public web config for the Day Planner Firebase project (Spark plan).
// these values are not secrets: firestore.rules is what keeps each account's data private.
export const FIREBASE_CONFIG: null | {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
} = {
  apiKey: "AIzaSyDy2lVnY9FYUeCxC0_APVrlFsdnhAtk0Cw",
  authDomain: "day-planner-2134a.firebaseapp.com",
  projectId: "day-planner-2134a",
  storageBucket: "day-planner-2134a.firebasestorage.app",
  messagingSenderId: "61226857201",
  appId: "1:61226857201:web:93b2f37be2d89fbcea6f50",
};
