import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';

const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyCmzKWGM7Au22MdCOQch3CilhhpcZBvWZc',
  authDomain: 'rishipov-f6562.firebaseapp.com',
  databaseURL: 'https://rishipov-f6562-default-rtdb.firebaseio.com',
  projectId: 'rishipov-f6562',
  storageBucket: 'rishipov-f6562.firebasestorage.app',
  messagingSenderId: '217652053875',
  appId: '1:217652053875:web:84b2fddb1509022d0e6706',
  measurementId: 'G-L37Q66526N',
};

const app: FirebaseApp = initializeApp(firebaseConfig);
export const db: Database = getDatabase(app);
export default app;
