import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  collection,
  getDoc,
  setDoc,
  type Firestore,
  type DocumentReference,
  type CollectionReference,
} from 'firebase/firestore';
import type { UserPrefs } from '../types/game';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBkTRR4idjw-vd7_JdaS9CAxZYFZM9bb7s',
  authDomain: 'mafia-5c5ba.firebaseapp.com',
  projectId: 'mafia-5c5ba',
  storageBucket: 'mafia-5c5ba.firebasestorage.app',
  messagingSenderId: '87754393874',
  appId: '1:87754393874:web:022184758ffa7f8e264bcb',
  measurementId: 'G-S4ZHBKDV07',
};

export const APP_ID = 'mafia-cursed-v5';
export const PREFS_STORAGE_KEY = 'mafia_cursed_prefs_v1';

class FirebaseClient {
  public app: FirebaseApp | null = null;
  public auth: Auth | null = null;
  public db: Firestore | null = null;
  public user: User | null = null;

  async init(): Promise<User> {
    if (!this.app) {
      this.app = initializeApp(FIREBASE_CONFIG);
      this.auth = getAuth(this.app);
      this.db = getFirestore(this.app);
    }
    if (!this.user) {
      await this.auth!.authStateReady();
      if (!this.auth!.currentUser) {
        await signInAnonymously(this.auth!);
      }
      if (this.auth!.currentUser) {
        this.user = this.auth!.currentUser;
      } else {
        await new Promise<void>((resolve) => {
          const unsub = onAuthStateChanged(this.auth!, (u) => {
            if (u) {
              this.user = u;
              unsub();
              resolve();
            }
          });
        });
      }
    }
    return this.user!;
  }

  prefsRef(): DocumentReference {
    return doc(this.db!, 'artifacts', APP_ID, 'users', this.user!.uid, 'profile', 'prefs');
  }

  roomRef(roomId: string): DocumentReference {
    return doc(this.db!, 'artifacts', APP_ID, 'public', 'data', 'mafia_rooms', roomId.toUpperCase());
  }

  privatePlayerRef(roomId: string, uid: string): DocumentReference {
    return doc(
      this.db!,
      'artifacts',
      APP_ID,
      'public',
      'data',
      'mafia_rooms',
      roomId.toUpperCase(),
      'privatePlayers',
      uid
    );
  }

  privateActionsCol(roomId: string): CollectionReference {
    return collection(
      this.db!,
      'artifacts',
      APP_ID,
      'public',
      'data',
      'mafia_rooms',
      roomId.toUpperCase(),
      'privateActions'
    );
  }

  privateActionRef(roomId: string, key: string): DocumentReference {
    return doc(
      this.db!,
      'artifacts',
      APP_ID,
      'public',
      'data',
      'mafia_rooms',
      roomId.toUpperCase(),
      'privateActions',
      key
    );
  }

  async loadUserPrefs(): Promise<Partial<UserPrefs> | null> {
    if (!this.user || !this.db) return null;
    try {
      const snap = await getDoc(this.prefsRef());
      return snap.exists() ? (snap.data() as Partial<UserPrefs>) : null;
    } catch {
      return null;
    }
  }

  async saveUserPrefs(prefs: UserPrefs): Promise<void> {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage failures
    }
    if (!this.user || !this.db) return;
    try {
      await setDoc(this.prefsRef(), { ...prefs }, { merge: true });
    } catch {
      // Ignore remote sync failures
    }
  }
}

export const firebaseClient = new FirebaseClient();
