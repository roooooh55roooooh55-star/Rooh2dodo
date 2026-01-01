
import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { Video, UserInteractions, AppView } from './types.ts';

export const LOGO_URL = "https://i.top4top.io/p_3643ksmii1.jpg";

const NEON_COLORS = [
  'shadow-[0_0_15px_rgba(220,38,38,0.5)] border-red-500',
  'shadow-[0_0_15px_rgba(34,211,238,0.5)] border-cyan-400',
  'shadow-[0_0_15px_rgba(234,179,8,0.5)] border-yellow-500',
  'shadow-[0_0_15px_rgba(168,85,247,0.5)] border-purple-500',
  'shadow-[0_0_15px_rgba(34,197,94,0.5)] border-green-500',
  'shadow-[0_0_15px_rgba(37,99,235,0.5)] border-blue-500',
];

const getNeonColor = (id: string) => {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash);
  return NEON_COLORS[Math.abs(hash) % NEON_COLORS.length];
};

export const getDeterministicStats = (seed: string) => {
  let hash = 0;
  if (!seed) return { views: 0, likes: 0 };
  for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash) + seed.charCodeAt(i);
  const baseViews = Math.abs(hash % 900000) + 500000; 
  const views = baseViews * (Math.abs(hash % 5) + 2); 
  const likes = Math.abs(Math.floor(views * (0.12 + (Math.abs(hash % 15) / 100)))); 
  return { views, likes };
};

export const formatBigNumber = (num: number) => {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
};

const MassDownloadLion: React.FC<{ isDownloading: boolean, isAllDownloaded: boolean, onClick: () => void }> = ({ isDownloading, isAllDownloaded, onClick }) => {
  const glowColor = isAllDownloaded ? '#22d3ee' : (isDownloading ? '#facc15' : '#a855f7');
  
  return (
    <button 
      onClick={onClick}
      className={`relative p-1.5 transition-all duration-500 active:scale-90 group ${isDownloading ? 'animate-pulse' : ''}`}
      title="تحميل جميع الأرواح"
    >
      <svg 
        className={`w-10 h-10 transition-all duration-700`} 
        viewBox="0 0 24 24" 
        fill="none"
        style={{ filter: `drop-shadow(0 0 8px ${glowColor})` }}
      >
        <path 
          d="M12 2c-4.4 0-8 3.6-8 8 0 2.2.9 4.2 2.3 5.7-.7 1.1-1.3 2.3-1.3 3.3 0 2.8 3.1 5 7 5s7-2.2 7-5c0-1-.6-2.2-1.3-3.3 1.4-1.5 2.3-3.5 2.3-5.7 0-4.4-3.6-8-8-8z" 
          stroke={glowColor} 
          strokeWidth="1.5" 
        />
        <circle cx="9" cy="9" r="1" fill={glowColor} />
        <circle cx="15" cy="9" r="1" fill={glowColor} />
        <path d="M10 14c1 0.8 3 0.8 4 0" stroke={glowColor} strokeWidth="1.5" strokeLinecap="round" />
        {isDownloading && (
          <circle cx="12" cy="12" r="9" stroke="#ffffff" strokeWidth="0.5" strokeDasharray="4 4" className="animate-spin" />
        )}
      </svg>
      {isAllDownloaded && (
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-cyan-400 rounded-full border border-white animate-ping"></div>
      )}
    </button>
  );
};

const JoyfulNeonLion: React.FC<{ isDownloading: boolean, hasDownloads: boolean, progress?: number }> = ({ isDownloading, hasDownloads, progress }) => {
  const glowColor = hasDownloads ? '#22d3ee' : (isDownloading ? '#facc15' : '#4b5563');
  return (
    <div className="relative group">
      <svg 
        className={`w-9 h-9 transition-all duration-500 ${isDownloading ? 'opacity-50' : ''}`} 
        viewBox="0 0 24 24" 
        fill="none"
        style={{ filter: `drop-shadow(0 0 5px ${glowColor})` }}
      >
        <path 
          d="M12 2c-4.4 0-8 3.6-8 8 0 2.2.9 4.2 2.3 5.7-.7 1.1-1.3 2.3-1.3 3.3 0 2.8 3.1 5 7 5s7-2.2 7-5c0-1-.6-2.2-1.3-3.3 1.4-1.5 2.3-3.5 2.3-5.7 0-4.4-3.6-8-8-8z" 
          stroke={glowColor} 
          strokeWidth="1.5" 
        />
        <circle cx="9" cy="9" r="1" fill={glowColor} />
        <circle cx="15" cy="9" r="1" fill={glowColor} />
        <path d="M10 14c1 0.8 3 0.8 4 0" stroke={glowColor} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {isDownloading && progress !== undefined && (
         <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-[9px] font-black text-yellow-400 drop-shadow-[0_0_2px_black]">{Math.round(progress)}%</span>
         </div>
      )}
      {!isDownloading && hasDownloads && (
        <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-cyan-400 rounded-full border border-black shadow-[0_0_5px_#22d3ee]"></div>
      )}
    </div>
  );
};

const VideoCardThumbnail: React.FC<{ 
  video: Video, 
  isOverlayActive: boolean, 
  interactions: UserInteractions,
  isFeatured?: boolean,
  onLike?: (id: string) => void
}> = ({ video, isOverlayActive, interactions, isFeatured, onLike }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stats = useMemo(() => video ? getDeterministicStats(video.video_url) : { views: 0, likes: 0 }, [video?.video_url]);
  if (!video) return null;

  const isLiked = interactions?.likedIds?.includes(video.id) || false;
  const watchItem = interactions?.watchHistory?.find(h => h.id === video.id);
  const progress = watchItem ? watchItem.progress : 0;
  const isWatched = progress > 0.95;
  const isNew = !watchItem || progress < 0.1;
  const neonStyle = getNeonColor(video.id);

  // تم تفعيل التشغيل التلقائي الصامت دائماً لحل مشكلة الشاشة السوداء
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    
    // محاولة التشغيل دائماً
    const playPromise = v.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        // إذا فشل التشغيل التلقائي، نتأكد من كتم الصوت ونحاول مرة أخرى
        v.muted = true;
        v.play().catch(() => {});
      });
    }

    if (isOverlayActive) {
      v.pause();
    }
  }, [video.video_url, isOverlayActive]);

  return (
    <div className={`w-full h-full relative bg-neutral-950 overflow-hidden group rounded-2xl border-2 transition-all duration-500 ${neonStyle} ${isFeatured ? 'scale-[1.02]' : 'hover:scale-[1.01]'}`}>
      <video 
        ref={videoRef} 
        key={video.video_url} 
        muted 
        loop 
        playsInline 
        autoPlay
        crossOrigin="anonymous"
        className="w-full h-full object-cover contrast-110 saturate-125 transition-all duration-700 pointer-events-none" 
      >
        <source src={video.video_url} type="video/mp4" />
      </video>
      
      {/* وسم جديد */}
      {isNew && (
        <div className="absolute top-2 left-2 z-30 bg-yellow-500 text-black text-[8px] font-black px-1.5 py-0.5 rounded-md shadow-[0_0_10px_#facc15] animate-bounce">جديد</div>
      )}

      {/* أيقونة الإعجاب (القلب) */}
      <div className="absolute top-2 right-2 z-30">
        <button onClick={(e) => { e.stopPropagation(); onLike?.(video.id); }} className={`p-1.5 rounded-lg backdrop-blur-md border-2 transition-all ${isLiked ? 'bg-red-600/30 border-red-500 shadow-[0_0_12px_#ef4444]' : 'bg-black/40 border-white/20'}`}>
          <svg className={`w-4 h-4 ${isLiked ? 'text-red-500' : 'text-gray-400'}`} fill={isLiked ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
          </svg>
        </button>
      </div>

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 z-20 pointer-events-none text-right">
        <p className="text-white text-[10px] font-black line-clamp-1 italic">{video.title}</p>
        <span className="text-[7px] font-black text-white/50">{formatBigNumber(stats.likes)} الإعجابات</span>
      </div>

      {progress > 0 && progress < 0.99 && (
        <div className="absolute bottom-0 left-0 w-full h-1 bg-white/10 z-30">
          <div className="h-full bg-red-600 shadow-[0_0_12px_red]" style={{ width: `${progress * 100}%` }}></div>
        </div>
      )}
    </div>
  );
};

const InteractiveMarquee: React.FC<{ videos: Video[], onPlay: (v: Video) => void, initialReverse?: boolean, isShorts?: boolean, interactions: UserInteractions }> = ({ videos, onPlay, initialReverse = false, isShorts = false, interactions }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftState, setScrollLeftState] = useState(0);
  const [internalSpeed, setInternalSpeed] = useState(initialReverse ? -0.8 : 0.8);
  const requestRef = useRef<number>(null);

  const displayVideos = useMemo(() => {
    if (videos.length === 0) return [];
    return videos.length < 5 ? [...videos, ...videos, ...videos, ...videos] : [...videos, ...videos, ...videos];
  }, [videos]);

  const animate = useCallback(() => {
    const container = containerRef.current;
    if (container && !isDragging) {
      container.scrollLeft += internalSpeed;
      const { scrollLeft, scrollWidth } = container;
      if (scrollWidth > 0) {
        const thirdWidth = scrollWidth / 3;
        if (scrollLeft >= (thirdWidth * 2)) container.scrollLeft -= thirdWidth;
        else if (scrollLeft <= 1) container.scrollLeft += thirdWidth;
      }
    }
    requestRef.current = requestAnimationFrame(animate);
  }, [isDragging, internalSpeed]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, [animate]);

  if (displayVideos.length === 0) return null;

  return (
    <div className={`relative overflow-hidden w-full ${isShorts ? 'h-64' : 'h-36'} bg-neutral-900/10 border-y border-white/5 shadow-inner`} dir="ltr">
      <div 
        ref={containerRef}
        onMouseDown={(e) => { setIsDragging(true); setStartX(e.pageX - (containerRef.current?.offsetLeft || 0)); setScrollLeftState(containerRef.current?.scrollLeft || 0); }}
        onMouseMove={(e) => { if (!isDragging || !containerRef.current) return; const x = e.pageX - (containerRef.current.offsetLeft || 0); containerRef.current.scrollLeft = scrollLeftState - (x - startX) * 1.5; }}
        onMouseUp={() => setIsDragging(false)}
        onTouchStart={(e) => { setIsDragging(true); setStartX(e.touches[0].pageX - (containerRef.current?.offsetLeft || 0)); setScrollLeftState(containerRef.current?.scrollLeft || 0); }}
        onTouchMove={(e) => { if (!isDragging || !containerRef.current) return; const x = e.touches[0].pageX - (containerRef.current.offsetLeft || 0); containerRef.current.scrollLeft = scrollLeftState - (x - startX) * 1.5; }}
        onTouchEnd={() => setIsDragging(false)}
        className="flex gap-4 px-6 h-full items-center overflow-x-auto scrollbar-hide cursor-grab active:cursor-grabbing select-none"
      >
        {displayVideos.map((item, idx) => (
          <div key={`${item.id}-${idx}`} onClick={() => !isDragging && onPlay(item)} className={`${isShorts ? 'w-36 h-56' : 'w-52 h-32'} shrink-0 rounded-2xl overflow-hidden border-2 relative active:scale-95 transition-all ${getNeonColor(item.id)}`} dir="rtl">
            <video muted loop playsInline autoPlay className="w-full h-full object-cover pointer-events-none">
                <source src={item.video_url} type="video/mp4" />
            </video>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2.5 backdrop-blur-[1px]">
              <p className="text-[10px] font-black text-white truncate italic text-right leading-none">{item.title}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const MainContent: React.FC<any> = ({ 
  videos, categoriesList, interactions, onPlayShort, onPlayLong, onCategoryClick, onHardRefresh, onOfflineClick, onMassDownload, isMassDownloading, loading, isOverlayActive, downloadProgress, onLike
}) => {
  const [pullOffset, setPullOffset] = useState(0);
  const [startY, setStartY] = useState(0);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [rotationKey, setRotationKey] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setRotationKey(k => k + 1), 15000);
    return () => clearInterval(timer);
  }, []);

  const safeVideos = useMemo(() => videos || [], [videos]);
  const isAllDownloaded = useMemo(() => safeVideos.length > 0 && safeVideos.every(v => interactions.downloadedIds.includes(v.id)), [safeVideos, interactions.downloadedIds]);

  const shortsOnly = useMemo(() => safeVideos.filter((v: any) => v && v.type === 'short'), [safeVideos]);
  const longsOnly = useMemo(() => safeVideos.filter((v: any) => v && v.type === 'long'), [safeVideos]);

  const rotateSelection = useCallback((arr: any[], count: number, offset: number = 0) => {
    if (arr.length <= count) return arr;
    const start = ((rotationKey + offset) * count) % arr.length;
    let selected = arr.slice(start, start + count);
    if (selected.length < count) selected = [...selected, ...arr.slice(0, count - selected.length)];
    return selected;
  }, [rotationKey]);

  const sections = [
    { title: "ومضات مرعبة سريعة", type: "short", marquee: true, reverse: false, list: rotateSelection(shortsOnly, 12, 0) },
    { title: "عرض الأساطير الطويلة", type: "long", marquee: true, reverse: true, list: rotateSelection(longsOnly, 8, 1) },
    { title: "المختار من القبو (شورتي)", type: "short", grid: true, list: rotateSelection(shortsOnly, 4, 2) },
    { title: "أهوال حصرية مختارة", type: "long", stack: true, list: rotateSelection(longsOnly, 4, 3) },
    { title: "ومضات من الجحيم", type: "short", marquee: true, reverse: true, list: rotateSelection(shortsOnly, 12, 4) },
    { title: "حكايات القبور الطويلة", type: "long", marquee: true, reverse: false, list: rotateSelection(longsOnly, 8, 5) },
    { title: "همسات الظلام (شورتي)", type: "short", grid: true, list: rotateSelection(shortsOnly, 4, 6) },
    { title: "كوابيس مستمرة", type: "long", stack: true, list: rotateSelection(longsOnly, 4, 7) },
    { title: "أرشيف الأهوال الأخير", type: "short", marquee: true, reverse: true, list: rotateSelection(shortsOnly, 12, 8) },
    { title: "الخروج من القبو", type: "long", marquee: true, reverse: false, list: rotateSelection(longsOnly, 8, 9) }
  ];

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return safeVideos.filter((v: any) => v && (v.title.toLowerCase().includes(searchQuery.toLowerCase()) || v.category.toLowerCase().includes(searchQuery.toLowerCase()))).slice(0, 15);
  }, [searchQuery, safeVideos]);

  return (
    <div 
      onTouchStart={(e) => window.scrollY === 0 && setStartY(e.touches[0].pageY)}
      onTouchMove={(e) => { if (startY === 0) return; const diff = e.touches[0].pageY - startY; if (diff > 0 && diff < 150) setPullOffset(diff); }}
      onTouchEnd={() => { if (pullOffset > 80) onHardRefresh(); setPullOffset(0); setStartY(0); }}
      className="flex flex-col pb-2 w-full bg-black min-h-screen relative"
      style={{ transform: `translateY(${pullOffset / 2}px)` }} dir="rtl"
    >
      <header className="flex items-center justify-between py-3 bg-black sticky top-0 z-[110] px-4 border-b border-white/5 shadow-lg">
        <div className="flex items-center gap-2" onClick={onHardRefresh}>
          <img src={LOGO_URL} className={`w-9 h-9 rounded-full border-2 transition-all duration-500 ${loading ? 'border-yellow-400 animate-pulse shadow-[0_0_15px_#facc15]' : 'border-red-600 shadow-[0_0_10px_red]'}`} />
          <h1 className={`text-base font-black italic transition-colors duration-500 ${loading ? 'text-yellow-400 drop-shadow-[0_0_15px_#facc15]' : 'text-red-600 drop-shadow-[0_0_12px_#dc2626]'}`}>الحديقة المرعبة</h1>
          
          {/* إطار التحديث المطلب */}
          {loading && (
            <div className="mr-2 px-2 py-0.5 rounded border border-yellow-500 text-yellow-500 text-[10px] font-black animate-pulse bg-yellow-500/10 shadow-[0_0_10px_#facc15]">تحديث</div>
          )}
        </div>
        
        <div className="flex items-center gap-2.5">
          <button 
            onClick={() => setIsSearchOpen(true)} 
            className="p-2.5 bg-white/5 border-2 border-white/20 text-white/90 hover:text-white transition-all active:scale-90 rounded-2xl shadow-[0_0_15px_rgba(255,255,255,0.2)] hover:border-white/40"
          >
            <svg className="w-5.5 h-5.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
          </button>
          
          <MassDownloadLion isDownloading={isMassDownloading} isAllDownloaded={isAllDownloaded} onClick={onMassDownload} />
          <button onClick={onOfflineClick} className="p-1 transition-all active:scale-90 relative">
            <JoyfulNeonLion isDownloading={!!downloadProgress} hasDownloads={interactions?.downloadedIds?.length > 0} progress={downloadProgress?.progress} />
          </button>
        </div>
      </header>

      {!loading && (
        <nav className="nav-container nav-mask relative h-14 bg-black/95 backdrop-blur-2xl z-[100] border-b border-white/10 sticky top-[60px] overflow-x-auto scrollbar-hide flex items-center">
          <div className="animate-marquee-train flex items-center gap-4 px-10">
            {[...(categoriesList || []), ...(categoriesList || [])].map((cat, idx) => (
              <button key={`${cat}-${idx}`} onClick={() => onCategoryClick(cat)} className="neon-white-led shrink-0 px-6 py-1.5 rounded-full text-[10px] font-black text-white italic whitespace-nowrap">{cat}</button>
            ))}
          </div>
        </nav>
      )}

      <div className="flex-1">
        {loading && safeVideos?.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center gap-4">
            <div className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin shadow-[0_0_15px_red]"></div>
            <p className="text-red-600 font-black animate-pulse italic">جاري استحضار الأرواح...</p>
          </div>
        ) : (
          sections.map((section, sIdx) => (
            <React.Fragment key={sIdx}>
              <SectionHeader title={section.title} color={section.type === 'short' ? "bg-red-500" : "bg-cyan-500"} />
              {section.marquee && (
                <InteractiveMarquee 
                  videos={section.list} 
                  onPlay={(v) => section.type === 'short' ? onPlayShort(v, section.list) : onPlayLong(v, section.list)} 
                  isShorts={section.type === 'short'} 
                  interactions={interactions} 
                  initialReverse={section.reverse} 
                />
              )}
              {section.grid && (
                <div className="px-4 grid grid-cols-2 gap-3.5 mt-2">
                  {section.list.map((v: any) => v && (
                    <div key={v.id} onClick={() => onPlayShort(v, shortsOnly)} className="aspect-[9/16] animate-in fade-in duration-500">
                      <VideoCardThumbnail video={v} interactions={interactions} isOverlayActive={isOverlayActive} isFeatured onLike={onLike} />
                    </div>
                  ))}
                </div>
              )}
              {section.stack && (
                <div className="px-4 space-y-3 mt-2">
                  {section.list.map((v: any) => v && (
                    <div key={v.id} onClick={() => onPlayLong(v, longsOnly)} className="aspect-video w-full animate-in zoom-in-95 duration-500">
                      <VideoCardThumbnail video={v} interactions={interactions} isOverlayActive={isOverlayActive} isFeatured onLike={onLike} />
                    </div>
                  ))}
                </div>
              )}
            </React.Fragment>
          ))
        )}
      </div>

      {/* مساحة إعلانات البانر المدمجة */}
      <div className="mt-4 px-4 pb-20">
        <div className="w-full h-[60px] bg-neutral-900/30 rounded-xl border border-white/5 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-red-600/5 via-transparent to-red-600/5 animate-pulse"></div>
        </div>
      </div>

      {isSearchOpen && (
        <div className="fixed inset-0 z-[1000] bg-black/95 backdrop-blur-xl flex flex-col animate-in fade-in duration-300">
          <div className="p-4 flex items-center gap-4 border-b-2 border-white/10 bg-black">
            <button onClick={() => setIsSearchOpen(false)} className="p-3.5 text-red-600 border-2 border-red-600 rounded-2xl shadow-[0_0_20px_red] active:scale-75 transition-all bg-red-600/10">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="3.5"><path d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
            <input 
              autoFocus type="text" placeholder="ابحث في أرشيف الحديقة..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-white/5 border-2 border-white/10 rounded-2xl py-4.5 px-7 text-white text-base outline-none focus:border-red-600 font-black text-right shadow-inner"
            />
          </div>
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {searchResults.map((v: any) => v && (
              <div key={v.id} onClick={() => { setIsSearchOpen(false); v.type === 'short' ? onPlayShort(v, shortsOnly) : onPlayLong(v, longsOnly); }} className={`flex gap-4.5 p-4 bg-white/5 rounded-3xl border-2 active:scale-95 transition-all ${getNeonColor(v.id)}`}>
                <div className="w-28 h-18 bg-black rounded-2xl overflow-hidden shrink-0 border-2 border-white/10">
                  <video muted autoPlay loop playsInline className="w-full h-full object-cover opacity-80">
                     <source src={v.video_url} type="video/mp4" />
                  </video>
                </div>
                <div className="flex flex-col justify-center flex-1 text-right">
                  <h3 className="text-sm font-black text-white italic line-clamp-1">{v.title}</h3>
                  <span className="text-[9px] text-red-500 font-black uppercase mt-1.5">{v.category}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const SectionHeader: React.FC<{ title: string, color: string }> = ({ title, color }) => (
  <div className="px-5 py-3 flex items-center gap-2.5">
    <div className={`w-1.5 h-3.5 ${color} rounded-full shadow-[0_0_12px_currentColor]`}></div>
    <h2 className="text-[11px] font-black text-white italic uppercase tracking-[0.15em] drop-shadow-md">{title}</h2>
  </div>
);

export default MainContent;
