
// This file is deprecated. Please use firebaseClient.ts
import { Video } from './types';

export const fetchCloudinaryVideos = async (): Promise<Video[]> => {
  console.warn("fetchCloudinaryVideos is deprecated. Use fetchVideosFromFirebase instead.");
  return [];
};
