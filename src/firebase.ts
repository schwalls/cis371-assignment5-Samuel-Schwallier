
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCAPTXpLv_52_Ovsbe6oItQXFu-b2ZbGCI",
  authDomain: "brew-portal-in-the-cloud.firebaseapp.com",
  projectId: "brew-portal-in-the-cloud",
  storageBucket: "brew-portal-in-the-cloud.firebasestorage.app",
  messagingSenderId: "269482165487",
  appId: "1:269482165487:web:bcd3caaf44dec838be471a"
};

const app = initializeApp(firebaseConfig);

const db = getFirestore(app);
const auth = getAuth(app);

export { db, auth };
export default db;
