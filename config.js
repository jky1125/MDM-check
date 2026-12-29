// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAWmBgWTADumFy5Y43nB-mAHWxzUEubHXU",
  authDomain: "mdm-check-cdae6.firebaseapp.com",
  projectId: "mdm-check-cdae6",
  storageBucket: "mdm-check-cdae6.firebasestorage.app",
  messagingSenderId: "37960609501",
  appId: "1:37960609501:web:5f8c31df3d2339305ab534",
  measurementId: "G-PN55H3GZ45"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
