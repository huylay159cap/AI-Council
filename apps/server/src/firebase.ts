import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { config } from "./config.js";

const app = getApps()[0] ?? initializeApp({
  credential: applicationDefault(),
  ...(config.firebaseProjectId ? { projectId: config.firebaseProjectId } : {})
});
export const adminAuth = getAuth(app);
export const db = getFirestore(app);
export { FieldValue };
