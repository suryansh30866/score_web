/*
 * Add the public web app config from Firebase Console > Project settings.
 * These values identify the project; database rules and Firebase Auth protect access.
 */
window.ROBO_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAWQm1jaztKjj9xOc6RMi_bFpKwChVqD4E",
  authDomain: "score-d1994.firebaseapp.com",
  databaseURL: "https://score-d1994-default-rtdb.firebaseio.com",
  projectId: "score-d1994",
  storageBucket: "score-d1994.firebasestorage.app",
  messagingSenderId: "214882239619",
  appId: "1:214882239619:web:e893ab881e9db015db87b6",
  measurementId: "G-858NYB013L"
};

/* The public admin ID is mapped to an email-shaped Firebase Authentication ID.
 * Create this account in Firebase Authentication and use the chosen password there. */
window.ROBO_SCOREKEEPER_ID = "batman";
window.ROBO_SCOREKEEPER_AUTH_EMAIL = "batman@score-d1994.firebaseapp.com";
