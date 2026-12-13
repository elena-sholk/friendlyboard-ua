const firebaseConfig = {
  apiKey: "AIzaSyDOHry_yv62EPpZlx4tq3YNUtZ8pfhCVos",
  authDomain: "friendlyboard-ua.firebaseapp.com",
  databaseURL: "https://friendlyboard-ua-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "friendlyboard-ua",
  storageBucket: "friendlyboard-ua.firebasestorage.app",
  messagingSenderId: "799739207156",
  appId: "1:799739207156:web:cc26106fc262fe66bdeda1"
};

if (typeof firebase !== 'undefined' && !firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
window.fbDatabase = typeof firebase !== 'undefined' ? firebase.database() : null;