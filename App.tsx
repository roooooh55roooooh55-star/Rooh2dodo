
import React, { useState, useEffect, useCallback, useMemo, Suspense, lazy } from 'react';
import { Video, AppView, UserInteractions } from './types.ts';
import { fetchVideosFromFirebase } from './firebaseClient.ts';
import { getRecommendedFeed } from './geminiService.ts';
import AppBar from './AppBar.tsx';
import MainContent from './MainContent.tsx';
import { downloadVideoWithProgress, removeVideoFromCache } from './offlineManager.ts';

const ShortsPlayerOverlay = lazy(() => import('./ShortsPlayerOverlay.tsx'));
const LongPlayerOverlay = lazy(() => import('./LongPlayerOverlay.tsx'));
const AdminDashboard = lazy(() => import('./AdminDashboard.tsx'));
const AIOracle = lazy(() => import('./AIOracle.tsx'));
const TrendPage = lazy(() => import('./TrendPage.tsx'));
const SavedPage = lazy(() => import('./SavedPage.tsx'));
const PrivacyPage = lazy(() => import('./PrivacyPage.tsx'));
const HiddenVideosPage = lazy(() => import('./HiddenVideosPage.tsx'));
const CategoryPage = lazy(() => import('./CategoryPage.tsx'));
const OfflinePage = lazy(() => import('./OfflinePage.tsx'));
const UnwatchedPage = lazy(() => import('./UnwatchedPage.tsx'));

export const OFFICIAL_CATEGORIES = [
  'هجمات مرعبة', 'رعب حقيقي', 'رعب الحيوانات', 'أخطر المشاهد',
  'أهوال مرعبة', 'رعب كوميدي', 'لحظات مرعبة', 'صدمه'
];

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<AppView>(AppView.HOME);
  const [activeCategory, setActiveCategory] = useState<string>('');
  const [rawVideos, setRawVideos] = useState<Video[]>([]); 
  const [loading, setLoading] = useState(true);
  const [selectedShort, setSelectedShort] = useState<{ video: Video, list: Video[] } | null>(null);
  const [selectedLong, setSelectedLong] = useState<{ video: Video, list: Video[] } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isMassDownloading, setIsMassDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{id: string, progress: number} | null>(null);

  const isOverlayActive = useMemo(() => !!selectedShort || !!selectedLong, [selectedShort, selectedLong]);

  const [interactions, setInteractions] = useState<UserInteractions>(() => {
    try {
      const saved = localStorage.getItem('al-hadiqa-interactions-v11');
      return saved ? JSON.parse(saved) : { likedIds: [], dislikedIds: [], savedIds: [], savedCategoryNames: [], watchHistory: [], downloadedIds: [] };
    } catch { return { likedIds: [], dislikedIds: [], savedIds: [], savedCategoryNames: [], watchHistory: [], downloadedIds: [] }; }
  });

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const loadData = useCallback(async (isHardRefresh = false) => {
    if (isHardRefresh) setLoading(true);
    try {
      const data = await fetchVideosFromFirebase();
      localStorage.setItem('app_videos_cache', JSON.stringify(data));
      
      // Basic recommendation sort (can be enhanced)
      const shuffled = [...data].sort(() => Math.random() - 0.5);
      setRawVideos(shuffled);
    } catch (err) {
      console.error("Load Error:", err);
      const cached = localStorage.getItem('app_videos_cache');
      if (cached) setRawVideos(JSON.parse(cached));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, []);
  useEffect(() => { localStorage.setItem('al-hadiqa-interactions-v11', JSON.stringify(interactions)); }, [interactions]);

  // Handlers
  const handleLikeToggle = (id: string) => setInteractions(p => ({ ...p, likedIds: p.likedIds.includes(id) ? p.likedIds.filter(x => x !== id) : [...p.likedIds, id] }));
  const handleDislike = (id: string) => setInteractions(p => ({ ...p, dislikedIds: [...p.dislikedIds, id] }));
  const handleDownloadToggle = async (video: Video) => {
    if (interactions.downloadedIds.includes(video.id)) {
      if (window.confirm("حذف من الخزنة؟")) {
        await removeVideoFromCache(video.video_url);
        setInteractions(p => ({ ...p, downloadedIds: p.downloadedIds.filter(id => id !== video.id) }));
      }
    } else {
      setDownloadProgress({ id: video.id, progress: 0 });
      const success = await downloadVideoWithProgress(video.video_url, (p) => setDownloadProgress({ id: video.id, progress: p }));
      if (success) setInteractions(p => ({ ...p, downloadedIds: [...new Set([...p.downloadedIds, video.id])] }));
      setDownloadProgress(null);
    }
  };

  const handleMassDownload = async () => {
    if (isMassDownloading || !window.confirm("تحميل الجميع؟")) return;
    setIsMassDownloading(true);
    for (const video of rawVideos) {
      if (!interactions.downloadedIds.includes(video.id)) {
        await downloadVideoWithProgress(video.video_url, () => {});
        setInteractions(p => ({ ...p, downloadedIds: [...new Set([...p.downloadedIds, video.id])] }));
      }
    }
    setIsMassDownloading(false);
  };

  const renderContent = () => {
    const longsOnly = rawVideos.filter(v => v.type === 'long');
    switch(currentView) {
      case AppView.OFFLINE: return <Suspense fallback={null}><OfflinePage allVideos={rawVideos} interactions={interactions} onPlayShort={(v, l) => setSelectedShort({video:v, list:l})} onPlayLong={(v) => setSelectedLong({video:v, list:longsOnly})} onBack={() => setCurrentView(AppView.HOME)} onUpdateInteractions={setInteractions} /></Suspense>;
      case AppView.CATEGORY: return <Suspense fallback={null}><CategoryPage category={activeCategory} allVideos={rawVideos} isSaved={interactions.savedCategoryNames.includes(activeCategory)} onToggleSave={() => setInteractions(p => ({...p, savedCategoryNames: p.savedCategoryNames.includes(activeCategory) ? p.savedCategoryNames.filter(c=>c!==activeCategory) : [...p.savedCategoryNames, activeCategory]}))} onPlayShort={(v, l) => setSelectedShort({video:v, list:l})} onPlayLong={(v) => setSelectedLong({video:v, list:longsOnly})} onBack={() => setCurrentView(AppView.HOME)} /></Suspense>;
      case AppView.ADMIN: return <Suspense fallback={null}><AdminDashboard onClose={() => setCurrentView(AppView.HOME)} categories={OFFICIAL_CATEGORIES} initialVideos={rawVideos} onNewVideo={(v) => setRawVideos(p => [v, ...p])} onUpdateVideo={(v) => setRawVideos(p => p.map(o => o.id === v.id ? v : o))} onDeleteVideo={(id) => setRawVideos(p => p.filter(v => v.id !== id))} /></Suspense>;
      case AppView.TREND: return <Suspense fallback={null}><TrendPage onPlayShort={(v, l) => setSelectedShort({video:v, list:l})} onPlayLong={(v) => setSelectedLong({video:v, list:longsOnly})} excludedIds={interactions.dislikedIds} /></Suspense>;
      case AppView.LIKES: return <Suspense fallback={null}><SavedPage savedIds={interactions.likedIds} savedCategories={[]} allVideos={rawVideos} onPlayShort={(v, l) => setSelectedShort({video:v, list:l})} onPlayLong={(v) => setSelectedLong({video:v, list:longsOnly})} onCategoryClick={(c) => { setActiveCategory(c); setCurrentView(AppView.CATEGORY); }} title="الإعجابات" /></Suspense>;
      case AppView.SAVED: return <Suspense fallback={null}><SavedPage savedIds={interactions.savedIds} savedCategories={interactions.savedCategoryNames} allVideos={rawVideos} onPlayShort={(v, l) => setSelectedShort({video:v, list:l})} onPlayLong={(v) => setSelectedLong({video:v, list:longsOnly})} onCategoryClick={(c) => { setActiveCategory(c); setCurrentView(AppView.CATEGORY); }} title="المحفوظات" /></Suspense>;
      case AppView.HIDDEN: return <Suspense fallback={null}><HiddenVideosPage interactions={interactions} allVideos={rawVideos} onRestore={(id) => setInteractions(p => ({...p, dislikedIds: p.dislikedIds.filter(x => x !== id)}))} onPlayShort={(v, l) => setSelectedShort({video:v, list:l})} onPlayLong={(v) => setSelectedLong({video:v, list:longsOnly})} /></Suspense>;
      case AppView.PRIVACY: return <Suspense fallback={null}><PrivacyPage onOpenAdmin={() => setCurrentView(AppView.ADMIN)} /></Suspense>;
      case AppView.UNWATCHED: return <Suspense fallback={null}><UnwatchedPage watchHistory={interactions.watchHistory} allVideos={rawVideos} onPlayShort={(v, l) => setSelectedShort({video:v, list:l})} onPlayLong={(v) => setSelectedLong({video:v, list:longsOnly})} /></Suspense>;
      default: return <MainContent videos={rawVideos} categoriesList={OFFICIAL_CATEGORIES} interactions={interactions} onPlayShort={(v, l) => setSelectedShort({video:v, list:l})} onPlayLong={(v, l) => setSelectedLong({video:v, list:l})} onCategoryClick={(c) => { setActiveCategory(c); setCurrentView(AppView.CATEGORY); }} onHardRefresh={() => loadData(true)} onOfflineClick={() => setCurrentView(AppView.OFFLINE)} onMassDownload={handleMassDownload} isMassDownloading={isMassDownloading} loading={loading} isOverlayActive={isOverlayActive} downloadProgress={downloadProgress} onLike={handleLikeToggle} />;
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <AppBar onViewChange={setCurrentView} onRefresh={() => loadData(false)} currentView={currentView} />
      <main className="pt-20 max-w-lg mx-auto overflow-x-hidden">{renderContent()}</main>
      <Suspense fallback={null}><AIOracle /></Suspense>
      {toast && <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[1100] bg-red-600 px-6 py-2 rounded-full font-bold shadow-lg shadow-red-600/40 text-xs text-center min-w-[200px]">{toast}</div>}
      {selectedShort && <Suspense fallback={null}><ShortsPlayerOverlay initialVideo={selectedShort.video} videoList={selectedShort.list} interactions={interactions} onClose={() => setSelectedShort(null)} onLike={handleLikeToggle} onDislike={handleDislike} onCategoryClick={(c) => { setActiveCategory(c); setCurrentView(AppView.CATEGORY); setSelectedShort(null); }} onSave={(id) => setInteractions(p => p.savedIds.includes(id) ? p : ({...p, savedIds: [...p.savedIds, id]}))} onProgress={(id, pr) => setInteractions(p => { const h = [...p.watchHistory]; const idx = h.findIndex(x => x.id === id); if (idx > -1) h[idx].progress = pr; else h.push({id, progress: pr}); return {...p, watchHistory: h}; })} onDownload={handleDownloadToggle} downloadProgress={downloadProgress} /></Suspense>}
      {selectedLong && <Suspense fallback={null}><LongPlayerOverlay video={selectedLong.video} allLongVideos={selectedLong.list} onClose={() => setSelectedLong(null)} onLike={() => handleLikeToggle(selectedLong.video.id)} onDislike={() => handleDislike(selectedLong.video.id)} onCategoryClick={(c) => { setActiveCategory(c); setCurrentView(AppView.CATEGORY); setSelectedLong(null); }} onSave={() => setInteractions(p => p.savedIds.includes(selectedLong.video.id) ? p : ({...p, savedIds: [...p.savedIds, selectedLong.video.id]}))} onSwitchVideo={(v) => setSelectedLong(p => p ? {...p, video: v} : null)} isLiked={interactions.likedIds.includes(selectedLong.video.id)} isDisliked={interactions.dislikedIds.includes(selectedLong.video.id)} isSaved={interactions.savedIds.includes(selectedLong.video.id)} isDownloaded={interactions.downloadedIds.includes(selectedLong.video.id)} onDownload={() => handleDownloadToggle(selectedLong.video)} downloadProgress={downloadProgress} onProgress={(pr) => setInteractions(p => { const h = [...p.watchHistory]; const idx = h.findIndex(x => x.id === selectedLong.video.id); if (idx > -1) h[idx].progress = pr; else h.push({id: selectedLong.video.id, progress: pr}); return {...p, watchHistory: h}; })} /></Suspense>}
    </div>
  );
};

export default App;
