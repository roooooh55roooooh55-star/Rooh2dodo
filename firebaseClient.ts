
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, collection, getDocs, addDoc, deleteDoc, doc, updateDoc, serverTimestamp, query, orderBy } from "firebase/firestore";
import { Video } from "./types";

// 1. إعدادات Firebase الثابتة
const firebaseConfig = {
  apiKey: "AIzaSyB-Your-Actual-Key-From-Console", 
  authDomain: "roohcontrol-f99a9.firebaseapp.com",
  projectId: "roohcontrol-f99a9",
  storageBucket: "roohcontrol-f99a9.appspot.com",
  messagingSenderId: "338927978250",
  appId: "1:338927978250:web:8d2a6b2c8c4a5b6d7e8f9g"
};

// 2. إعدادات R2 والـ Worker (تم التثبيت بالرابط الجديد)
export const getR2Config = () => {
  // تم تحديث الرابط إلى Worker الجديد الخاص بك
  const myRealWorkerUrl = 'https://bold-king-9a8e.roohr4046.workers.dev';

  // نحاول جلب إعدادات مخصصة من التخزين المحلي (اختياري) إذا قام الأدمن بتغييرها يدوياً
  try {
    const stored = localStorage.getItem('hadiqa_r2_config');
    if (stored) {
      const parsed = JSON.parse(stored);
      // نستخدم الإعدادات المحفوظة فقط إذا كانت صالحة ولا تحتوي على القيمة الافتراضية
      if (parsed.workerUrl && !parsed.workerUrl.includes('yourname')) {
         return parsed;
      }
    }
  } catch (e) { console.error(e); }

  return {
    workerUrl: myRealWorkerUrl, 
    publicUrl: 'https://pub-6ec2273e65fd69c15933ae976f28e832.r2.dev'
  };
};

// تهيئة Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app);

// دوال مساعدة للتوافق
export const getFirebaseConfig = () => firebaseConfig;
export const reinitializeFirebase = async () => { window.location.reload(); };

const COLLECTION_NAME = "horror_library";

// --- دوال قاعدة البيانات (Firestore) ---

export const fetchVideosFromFirebase = async (): Promise<Video[]> => {
  try {
    const q = query(collection(db, COLLECTION_NAME), orderBy("createdAt", "desc"));
    const querySnapshot = await getDocs(q);
    
    return querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        public_id: doc.id,
        video_url: data.video_url,
        title: data.title,
        category: data.category,
        type: data.type === 'short' ? 'short' : 'long',
        likes: data.likes || 0,
        views: data.views || 0,
        created_at: data.createdAt ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
        tags: data.tags || [],
        external_link: data.external_link
      } as Video;
    });
  } catch (error) {
    console.error("Error fetching videos:", error);
    const cached = localStorage.getItem('app_videos_cache');
    return cached ? JSON.parse(cached) : [];
  }
};

export const addVideoToFirestore = async (videoData: Partial<Video>) => {
  try {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      title: videoData.title,
      category: videoData.category,
      video_url: videoData.video_url,
      type: videoData.type || 'long',
      tags: videoData.tags || [],
      likes: 0,
      views: 0,
      external_link: videoData.external_link || "",
      createdAt: serverTimestamp()
    });
    return docRef.id;
  } catch (e) {
    console.error("Error adding document: ", e);
    throw e;
  }
};

export const updateVideoInFirestore = async (id: string, updates: Partial<Video>) => {
  try {
    const videoRef = doc(db, COLLECTION_NAME, id);
    const cleanUpdates = JSON.parse(JSON.stringify(updates)); 
    delete cleanUpdates.id;
    delete cleanUpdates.public_id;
    await updateDoc(videoRef, cleanUpdates);
    return true;
  } catch (e) {
    console.error("Error updating document: ", e);
    return false;
  }
};

export const deleteVideoFromFirestore = async (id: string) => {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    return true;
  } catch (e) {
    console.error("Error deleting document: ", e);
    return false;
  }
};
