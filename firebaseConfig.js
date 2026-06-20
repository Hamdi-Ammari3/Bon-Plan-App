import { initializeApp } from "firebase/app"
import { getFirestore } from "firebase/firestore"

/*
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
*/

const firebaseConfig = {
  apiKey: "AIzaSyBgnTeU_c2XvDFyifu5JG-3DxtoGBM9roU",
  authDomain: "waffer-741af.firebaseapp.com",
  projectId: "waffer-741af",
  storageBucket: "waffer-741af.firebasestorage.app",
  messagingSenderId: "468206603479",
  appId: "468206603479:web:00c83b7e55a9bde2503492",
};

const app = initializeApp(firebaseConfig)
export const DB = getFirestore(app)