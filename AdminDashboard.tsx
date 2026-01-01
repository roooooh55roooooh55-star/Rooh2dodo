
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Video } from './types';
import { 
  addVideoToFirestore, 
  updateVideoInFirestore, 
  deleteVideoFromFirestore, 
  getR2Config,
  getFirebaseConfig
} from './firebaseClient';

const LOGO_URL = "https://i.top4top.io/p_3643ksmii1.jpg";
const ROOH_R2_PUBLIC_URL = "https://pub-6ec2273e65fd69c15933ae976f28e832.r2.dev";

// --- Types ---

interface QueueItem {
  id: string;
  file: File;
  title: string;
  category: string;
  type: 'short' | 'long';
  progress: number;
  status: 'pending' | 'uploading' | 'processing' | 'success' | 'error';
  errorMsg?: string;
  previewUrl: string;
  xhr?: XMLHttpRequest;
}

interface DraftVideo {
  file: File | null;
  previewUrl: string;
  title: string;
  category: string;
  type: 'short' | 'long';
  externalUrl: string; 
}

interface AdminDashboardProps {
  onClose: () => void;
  categories: string[];
  initialVideos: Video[];
  onNewVideo?: (v: Video) => void;
  onUpdateVideo?: (v: Video) => void;
  onDeleteVideo?: (id: string) => void;
}

type AdminTab = 'UPLOAD' | 'LIBRARY' | 'SYSTEM';

const AdminDashboard: React.FC<AdminDashboardProps> = ({ 
  onClose, categories, initialVideos, onNewVideo, onUpdateVideo, onDeleteVideo
}) => {
  const [currentPasscode, setCurrentPasscode] = useState(() => {
    const stored = localStorage.getItem('hadiqa-admin-pass');
    return stored ? stored.trim() : '506070';
  });
  const [passcode, setPasscode] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('UPLOAD');
  const [videos, setVideos] = useState<Video[]>(initialVideos);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);

  const [uploadQueue, setUploadQueue] = useState<QueueItem[]>([]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<DraftVideo>({
    file: null,
    previewUrl: '',
    title: '',
    category: categories[0],
    type: 'long', 
    externalUrl: '',
  });

  useEffect(() => { setVideos(initialVideos); }, [initialVideos]);

  const handleNumPress = (num: string) => { if (passcode.length < 6) setPasscode(prev => prev + num); };
  const handleClear = () => setPasscode('');
  const handleAuth = () => {
    if (passcode === currentPasscode || passcode === '506070') {
      setIsAuthenticated(true);
      setPasscode('');
    } else { 
      const keypad = document.getElementById('keypad-container');
      if(keypad) {
        keypad.classList.add('animate-pulse', 'border-red-600');
        setTimeout(() => keypad.classList.remove('animate-pulse', 'border-red-600'), 500);
      }
      if (navigator.vibrate) navigator.vibrate(200);
      alert("رمز خاطئ! جرب 506070"); 
      setPasscode(''); 
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const videoUrl = URL.createObjectURL(file);
      
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        const type = video.videoHeight > video.videoWidth ? 'short' : 'long';
        setDraft(prev => ({
          ...prev,
          file: file,
          previewUrl: videoUrl,
          title: file.name.replace(/\.[^/.]+$/, ""),
          type: type, 
        }));
      };
      video.onerror = () => {
         setDraft(prev => ({
          ...prev,
          file: file,
          previewUrl: videoUrl,
          title: file.name,
          type: 'long',
        }));
      };
      video.src = videoUrl;
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAddToQueue = () => {
    if (!draft.title) { alert("⚠️ يرجى كتابة عنوان للفيديو!"); return; }
    
    if (draft.file) {
      const newItem: QueueItem = {
        id: Date.now().toString(),
        file: draft.file,
        title: draft.title,
        category: draft.category,
        type: draft.type,
        previewUrl: draft.previewUrl,
        progress: 0,
        status: 'pending'
      };

      setUploadQueue(prev => [newItem, ...prev]);
      
      setDraft({
        file: null, previewUrl: '', title: '', category: categories[0], 
        type: 'long', externalUrl: ''
      });

      // Start Process Immediately
      setTimeout(() => processQueueItem(newItem), 100);
    } 
    else if (draft.externalUrl) {
       saveExternalLinkToFirebase(draft.externalUrl, draft.title, draft.category, draft.type === 'short');
       setDraft(prev => ({ ...prev, title: '', externalUrl: '' }));
       alert("تم حفظ الرابط الخارجي بنجاح وانتقل للمكتبة.");
    } else {
       alert("⚠️ يرجى اختيار ملف أو رابط!");
    }
  };

  const processQueueItem = (item: QueueItem) => {
    const updateItem = (id: string, updates: Partial<QueueItem>) => {
      setUploadQueue(prev => prev.map(i => i.id === id ? { ...i, ...updates } : i));
    };

    updateItem(item.id, { status: 'uploading', progress: 0 });

    const WORKER_ENDPOINT = 'https://bold-king-9a8e.roohr4046.workers.dev';
    const timestamp = Date.now();
    
    // Ensure .mp4 extension for compatibility
    let safeName = item.file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    if (!safeName.toLowerCase().endsWith('.mp4')) {
      safeName += '.mp4';
    }
    const fileName = `${timestamp}-${safeName}`;
    const uploadUrl = `${WORKER_ENDPOINT}/${encodeURIComponent(fileName)}`;

    console.log(`[Queue ${item.id}] Starting upload to: ${uploadUrl}`);

    const xhr = new XMLHttpRequest();
    updateItem(item.id, { xhr });

    xhr.open('PUT', uploadUrl, true);
    // FORCE Content-Type to video/mp4 to prevent black screen issues
    xhr.setRequestHeader('Content-Type', 'video/mp4');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const percentComplete = (event.loaded / event.total) * 90;
        updateItem(item.id, { progress: percentComplete });
      }
    };

    xhr.onload = async () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        console.log(`[Queue ${item.id}] Physical upload success.`);
        updateItem(item.id, { progress: 95, status: 'processing' });

        try {
          const publicBase = ROOH_R2_PUBLIC_URL;
          // Ensure clean URL construction
          const cleanBase = publicBase.endsWith('/') ? publicBase.slice(0, -1) : publicBase;
          const finalPublicUrl = `${cleanBase}/${encodeURIComponent(fileName)}`;

          console.log(`[Queue ${item.id}] Saving permanent URL: ${finalPublicUrl}`);

          // Save to Firestore IMMEDIATELY with the PERMANENT URL
          const docId = await addVideoToFirestore({
            title: item.title,
            category: item.category,
            video_url: finalPublicUrl,
            type: item.type, 
            tags: [],
            external_link: ''
          });

          // Update Local State with the REAL data from DB (Permanent URL)
          const newVideo: Video = {
            id: docId, public_id: docId, 
            title: item.title, category: item.category, 
            video_url: finalPublicUrl, type: item.type, 
            likes: 0, views: 0, created_at: new Date().toISOString()
          };

          setVideos(prev => [newVideo, ...prev]);
          if (onNewVideo) onNewVideo(newVideo);

          updateItem(item.id, { progress: 100, status: 'success' });
          
          setTimeout(() => {
            setUploadQueue(prev => prev.filter(i => i.id !== item.id));
          }, 3000);

        } catch (fbError: any) {
          console.error(`[Queue ${item.id}] Firebase Error:`, fbError);
          updateItem(item.id, { status: 'error', errorMsg: 'فشل الحفظ في قاعدة البيانات: ' + fbError.message });
        }

      } else {
        const errText = xhr.responseText || xhr.statusText;
        console.error(`[Queue ${item.id}] Upload Failed: ${xhr.status} ${errText}`);
        updateItem(item.id, { status: 'error', errorMsg: `فشل الرفع: ${xhr.status}` });
      }
    };

    xhr.onerror = () => {
      console.error(`[Queue ${item.id}] Network Error`);
      updateItem(item.id, { status: 'error', errorMsg: 'خطأ في الشبكة' });
    };

    xhr.send(item.file);
  };

  const saveExternalLinkToFirebase = async (url: string, title: string, category: string, isShort: boolean) => {
      const docId = await addVideoToFirestore({
        title, category, video_url: url, type: isShort ? 'short' : 'long', tags: [], external_link: ''
      });
      const newVideo: Video = {
        id: docId, public_id: docId, title, category, video_url: url, type: isShort ? 'short' : 'long', likes: 0, views: 0, created_at: new Date().toISOString()
      };
      setVideos(prev => [newVideo, ...prev]);
      if (onNewVideo) onNewVideo(newVideo);
  };

  const handleEditSave = async (v: Video) => {
    const success = await updateVideoInFirestore(v.id, v);
    if (success) {
      setVideos(p => p.map(item => item.id === v.id ? v : item));
      setEditingVideo(null);
      if (onUpdateVideo) onUpdateVideo(v);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("حذف نهائي؟")) {
      await deleteVideoFromFirestore(id);
      setVideos(p => p.filter(x => x.id !== id));
      if (onDeleteVideo) onDeleteVideo(id);
      setEditingVideo(null);
    }
  };

  const filteredVideos = useMemo(() => {
    return videos.filter(v => v.title.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [videos, searchQuery]);


  if (!isAuthenticated) return (
    <div className="fixed inset-0 z-[2000] bg-black flex flex-col items-center justify-center p-6 touch-none" dir="rtl">
        <img src={LOGO_URL} className="w-24 h-24 rounded-full border-4 border-red-600 mb-8 shadow-[0_0_40px_red]" />
        <h2 className="text-2xl font-black text-red-600 mb-8 italic tracking-tighter text-center">لوحة المطورين</h2>
        
        <div className="flex gap-3 mb-12">
          {[1,2,3,4,5,6].map((_, i) => (
            <div key={i} className={`w-5 h-5 rounded-full border-2 border-red-600 transition-all duration-200 ${passcode.length > i ? 'bg-red-600 shadow-[0_0_15px_red] scale-110' : 'bg-transparent'}`}></div>
          ))}
        </div>

        <div id="keypad-container" className="grid grid-cols-3 gap-5 max-w-[300px] border border-transparent rounded-3xl p-2 transition-colors select-none">
          {[1,2,3,4,5,6,7,8,9].map(num => (
            <button key={num} type="button" onClick={() => handleNumPress(num.toString())} className="w-20 h-20 bg-neutral-900/80 rounded-3xl text-3xl font-black border-2 border-white/10 active:bg-red-600 active:border-white transition-all text-white shadow-lg active:scale-95 touch-manipulation cursor-pointer flex items-center justify-center">{num}</button>
          ))}
          <button type="button" onClick={handleClear} className="w-20 h-20 bg-red-950/30 rounded-3xl text-sm font-black border-2 border-red-600/20 text-red-500 hover:bg-red-900/50 active:scale-95 transition-all flex items-center justify-center touch-manipulation cursor-pointer">مسح</button>
          <button type="button" onClick={() => handleNumPress('0')} className="w-20 h-20 bg-neutral-900/80 rounded-3xl text-3xl font-black border-2 border-white/10 text-white active:bg-red-600 active:border-white transition-all active:scale-95 flex items-center justify-center touch-manipulation cursor-pointer">0</button>
          <button type="button" onClick={handleAuth} className="w-20 h-20 bg-red-600 rounded-3xl text-sm font-black text-white border-2 border-red-400 hover:bg-red-500 shadow-[0_0_15px_red] active:scale-95 transition-all flex items-center justify-center touch-manipulation cursor-pointer">دخول</button>
        </div>
        <button onClick={onClose} className="mt-16 text-gray-600 font-bold underline hover:text-white transition-colors cursor-pointer">العودة للتطبيق</button>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[2000] bg-[#020202] flex flex-col" dir="rtl">
      <div className="h-20 border-b border-white/10 flex items-center justify-between px-6 bg-black/90 shrink-0">
        <div className="flex items-center gap-6">
           <h1 className="text-red-600 font-black italic hidden md:block">لوحة التحكم</h1>
           <div className="flex bg-neutral-900/50 rounded-xl p-1 border border-white/10">
              <button onClick={() => setActiveTab('UPLOAD')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'UPLOAD' ? 'bg-white/10 text-white shadow' : 'text-gray-500 hover:text-white'}`}>الرفع</button>
              <button onClick={() => setActiveTab('LIBRARY')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'LIBRARY' ? 'bg-white/10 text-white shadow' : 'text-gray-500 hover:text-white'}`}>المكتبة</button>
              <button onClick={() => setActiveTab('SYSTEM')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'SYSTEM' ? 'bg-white/10 text-white shadow' : 'text-gray-500 hover:text-white'}`}>النظام</button>
           </div>
        </div>
        <button onClick={onClose} className="p-2 bg-white/5 rounded-full text-gray-400 hover:text-white hover:bg-red-600 transition-all"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg></button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 relative"> 
        {activeTab === 'UPLOAD' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-neutral-900/60 border border-white/10 rounded-3xl p-6 shadow-xl relative overflow-hidden">
               <div className="absolute top-0 right-0 w-32 h-32 bg-red-600/5 blur-3xl rounded-full pointer-events-none"></div>
               <h2 className="text-white font-bold mb-4 flex items-center gap-2">
                 <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                 إضافة فيديو جديد
               </h2>
               
               <div className="flex flex-col md:flex-row gap-6">
                 <div className="w-full md:w-1/3 aspect-video bg-black rounded-2xl border-2 border-dashed border-white/20 flex flex-col items-center justify-center relative overflow-hidden group hover:border-red-600/50 transition-colors">
                    {draft.file ? (
                      <video controls className="w-full h-full object-contain">
                        <source src={draft.previewUrl} type="video/mp4" />
                      </video>
                    ) : (
                      <>
                        <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" accept="video/*" />
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="flex flex-col items-center gap-2 text-gray-500 hover:text-white transition-colors cursor-pointer z-10">
                          <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/></svg>
                          <span className="text-xs font-bold">اضغط لاختيار فيديو</span>
                        </button>
                      </>
                    )}
                 </div>

                 <div className="flex-1 flex flex-col gap-4">
                    <div className="flex gap-4">
                      <div className="flex-1 space-y-1">
                        <label className="text-[10px] text-gray-400 font-bold">عنوان الفيديو</label>
                        <input type="text" value={draft.title} onChange={e => setDraft(p => ({...p, title: e.target.value}))} className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:border-red-600 outline-none" placeholder="اكتب العنوان..." />
                      </div>
                      <div className="w-1/3 space-y-1">
                        <label className="text-[10px] text-gray-400 font-bold">النوع</label>
                        <select 
                          value={draft.type} 
                          onChange={e => setDraft(p => ({...p, type: e.target.value as 'short' | 'long'}))}
                          className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:border-red-600 outline-none"
                        >
                          <option value="long">فيديو طويل</option>
                          <option value="short">شورت</option>
                        </select>
                      </div>
                      <div className="w-1/3 space-y-1">
                        <label className="text-[10px] text-gray-400 font-bold">القسم</label>
                        <select value={draft.category} onChange={e => setDraft(p => ({...p, category: e.target.value}))} className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:border-red-600 outline-none">
                          {categories.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    </div>

                    {!draft.file && (
                      <div className="space-y-1">
                        <label className="text-[10px] text-gray-400 font-bold">رابط خارجي (اختياري)</label>
                        <input type="text" value={draft.externalUrl} onChange={e => setDraft(p => ({...p, externalUrl: e.target.value}))} className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-blue-400 text-sm focus:border-blue-600 outline-none font-mono" placeholder="https://..." />
                      </div>
                    )}
                    
                    <button type="button" onClick={handleAddToQueue} className="mt-auto w-full h-12 bg-red-600 hover:bg-red-500 rounded-xl font-black text-white shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2">
                         <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>
                         <span>بدء الرفع (Add to Queue)</span>
                    </button>
                 </div>
               </div>
            </div>

            {/* Upload Queue Area - Directly below upload box */}
            {uploadQueue.length > 0 && (
              <div className="space-y-3 animate-in fade-in slide-in-from-top-4">
                 <h3 className="text-xs font-bold text-gray-400 px-2">طابور التحميل ({uploadQueue.length})</h3>
                 {uploadQueue.map(item => (
                   <div key={item.id} className="bg-neutral-900 border border-white/10 rounded-2xl p-4 flex gap-4 items-center relative overflow-hidden">
                      <div className={`absolute bottom-0 left-0 h-1 bg-green-500 transition-all duration-300`} style={{ width: `${item.progress}%` }}></div>
                      <div className="w-12 h-12 bg-black rounded-lg overflow-hidden shrink-0 border border-white/10">
                         <video className="w-full h-full object-cover opacity-60">
                            <source src={item.previewUrl} type="video/mp4" />
                         </video>
                      </div>
                      <div className="flex-1">
                         <h4 className="text-sm font-bold text-white">{item.title}</h4>
                         <div className="flex items-center gap-2 mt-1">
                            {item.status === 'uploading' && <span className="text-[10px] text-yellow-400 animate-pulse">جاري الرفع الفيزيائي ({Math.round(item.progress)}%)...</span>}
                            {item.status === 'processing' && <span className="text-[10px] text-blue-400 animate-pulse">تسجيل في قاعدة البيانات...</span>}
                            {item.status === 'success' && <span className="text-[10px] text-green-500 font-bold">تم الرفع بنجاح!</span>}
                            {item.status === 'error' && <span className="text-[10px] text-red-500 font-bold">خطأ: {item.errorMsg}</span>}
                         </div>
                      </div>
                      <div className="text-right">
                         <span className="text-xs font-mono font-bold text-white">{Math.round(item.progress)}%</span>
                      </div>
                   </div>
                 ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'LIBRARY' && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 bg-neutral-900 p-4 rounded-2xl border border-white/10">
               <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
               <input type="text" placeholder="بحث في المكتبة..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="bg-transparent border-none outline-none text-white text-sm flex-1" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-40">
              {filteredVideos.map(v => (
                <div key={v.id} className="bg-neutral-900 border border-white/5 p-3 rounded-2xl flex gap-3 relative group hover:border-white/20 transition-all">
                  <div className="w-24 h-24 bg-black rounded-xl overflow-hidden relative shrink-0">
                    <video className="w-full h-full object-cover opacity-80" muted playsInline crossOrigin="anonymous">
                        <source src={v.video_url} type="video/mp4" />
                    </video>
                    <span className={`absolute bottom-1 right-1 px-1 rounded text-[8px] font-bold text-white ${v.type==='short' ? 'bg-purple-600' : 'bg-blue-600'}`}>{v.type}</span>
                  </div>
                  <div className="flex-1 overflow-hidden flex flex-col justify-between py-1">
                    <div>
                      <h3 className="text-xs font-bold text-white truncate mb-1" title={v.title}>{v.title}</h3>
                      <span className="text-[9px] text-gray-500 bg-white/5 px-1.5 py-0.5 rounded">{v.category}</span>
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button onClick={() => setEditingVideo(v)} className="text-[9px] bg-blue-900/20 px-3 py-1.5 rounded text-blue-400 hover:bg-blue-600 hover:text-white transition-colors">تعديل</button>
                      <button onClick={() => handleDelete(v.id)} className="text-[9px] bg-red-900/20 px-3 py-1.5 rounded text-red-500 hover:bg-red-600 hover:text-white transition-colors">حذف</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'SYSTEM' && (
          <SystemStatusPage onPasscodeChange={(newPass) => { localStorage.setItem('hadiqa-admin-pass', newPass); setCurrentPasscode(newPass); }} />
        )}
      </div>

      {editingVideo && (
        <VideoEditorPage video={editingVideo} categories={categories} onClose={() => setEditingVideo(null)} onSave={handleEditSave} onDelete={handleDelete} />
      )}
    </div>
  );
};

const SystemStatusPage: React.FC<{ onPasscodeChange: (pass: string) => void }> = ({ onPasscodeChange }) => {
  const [fbConfig, setFbConfig] = useState(() => getFirebaseConfig() || { apiKey: '', authDomain: '', projectId: 'roohcontrol-f99a9', storageBucket: '', messagingSenderId: '', appId: '' });
  const [r2Config, setR2Config] = useState(() => getR2Config() || { workerUrl: '', publicUrl: ROOH_R2_PUBLIC_URL });
  const [newPass, setNewPass] = useState('');
  
  const handleSave = () => {
       localStorage.setItem('hadiqa_firebase_config', JSON.stringify(fbConfig));
       localStorage.setItem('hadiqa_r2_config', JSON.stringify(r2Config));
       alert("✅ تم حفظ الإعدادات! سيتم استخدامها في عمليات الرفع القادمة.");
  };

  const handleChangePass = () => {
    if (newPass.length < 4) { alert('كلمة المرور قصيرة'); return; }
    onPasscodeChange(newPass);
    setNewPass('');
    alert('تم تحديث كلمة المرور.');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 pb-32">
       <div className="p-6 rounded-3xl border bg-neutral-900 border-white/10">
          <div className="flex justify-between items-center relative z-10">
             <div>
                <h2 className="text-xl font-black text-white">إعدادات النظام</h2>
                <p className="text-xs text-gray-400 mt-1">هام: تأكد من وضع رابط الـ Worker الصحيح لتجنب أخطاء الرفع.</p>
             </div>
             <button onClick={handleSave} className="bg-white text-black px-6 py-3 rounded-xl font-black hover:bg-gray-200 active:scale-95 transition-all">حفظ الإعدادات</button>
          </div>
       </div>

       <div className="bg-neutral-900/50 border border-white/10 p-6 rounded-3xl space-y-4">
          <div className="flex items-center gap-2 mb-2">
             <div className={`w-3 h-3 rounded-full ${r2Config.workerUrl && !r2Config.workerUrl.includes('your-worker-name') ? 'bg-cyan-500 shadow-[0_0_10px_cyan]' : 'bg-red-500 animate-pulse'}`}></div>
             <h3 className="text-white font-bold">إعدادات Cloudflare R2</h3>
          </div>
          <div className="space-y-4">
             <div className="space-y-1">
                <label className="text-[10px] text-gray-500 font-bold">Worker Upload URL</label>
                <input type="text" value={r2Config.workerUrl} onChange={e => setR2Config({...r2Config, workerUrl: e.target.value})} className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs text-white font-mono focus:border-cyan-500 outline-none" placeholder="https://my-worker.myname.workers.dev" />
             </div>
             <div className="space-y-1">
                <label className="text-[10px] text-gray-500 font-bold">Public Bucket Domain</label>
                <input type="text" value={r2Config.publicUrl} onChange={e => setR2Config({...r2Config, publicUrl: e.target.value})} className="w-full bg-black border border-white/10 rounded-xl p-3 text-xs text-white font-mono focus:border-cyan-500 outline-none" placeholder={ROOH_R2_PUBLIC_URL} />
             </div>
          </div>
       </div>

       <div className="bg-red-900/10 border border-red-900/30 p-4 rounded-2xl flex items-center gap-4 mt-8">
           <input type="text" value={newPass} onChange={e => setNewPass(e.target.value)} className="flex-1 bg-black border border-red-900/30 rounded-xl p-3 text-white text-xs" placeholder="رمز مرور جديد للوحة التحكم..." />
           <button onClick={handleChangePass} className="bg-red-600 text-white px-4 py-3 rounded-xl font-bold text-xs">تغيير الرمز</button>
        </div>
    </div>
  );
};

const VideoEditorPage: React.FC<{ 
  video: Video, 
  categories: string[], 
  onClose: () => void, 
  onSave: (v: Video) => Promise<void>,
  onDelete: (id: string) => Promise<void> 
}> = ({ video, categories, onClose, onSave, onDelete }) => {
  const [v, setV] = useState<Video>({ ...video });
  return (
    <div className="absolute inset-0 z-[2020] bg-[#050505] flex flex-col p-6 animate-in slide-in-from-bottom" dir="rtl">
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-white font-bold text-xl">تعديل الفيديو</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-white">إغلاق</button>
        </div>
        <div className="space-y-6 max-w-lg mx-auto w-full">
            <div className="w-full aspect-video bg-black rounded-xl overflow-hidden border border-white/10">
                <video controls className="w-full h-full object-contain" crossOrigin="anonymous">
                   <source src={v.video_url} type="video/mp4" />
                </video>
            </div>
            <div className="space-y-2">
                <label className="text-xs text-gray-500">العنوان</label>
                <input className="w-full bg-neutral-900 border border-white/10 p-3 rounded-xl text-white outline-none focus:border-blue-500" value={v.title} onChange={e => setV({...v, title: e.target.value})} />
            </div>
            <div className="space-y-2">
                <label className="text-xs text-gray-500">النوع</label>
                <select 
                   className="w-full bg-neutral-900 border border-white/10 p-3 rounded-xl text-white outline-none focus:border-blue-500" 
                   value={v.type} 
                   onChange={e => setV({...v, type: e.target.value as 'short'|'long'})}
                >
                    <option value="long">فيديو طويل</option>
                    <option value="short">شورت</option>
                </select>
            </div>
            <div className="space-y-2">
                <label className="text-xs text-gray-500">القسم</label>
                <select className="w-full bg-neutral-900 border border-white/10 p-3 rounded-xl text-white outline-none focus:border-blue-500" value={v.category} onChange={e => setV({...v, category: e.target.value})}>
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
            </div>
            <div className="flex gap-4 pt-4">
                <button onClick={() => onSave(v)} className="flex-1 bg-blue-600 hover:bg-blue-500 p-4 rounded-xl text-white font-bold transition-all">حفظ التغييرات</button>
                <button onClick={() => onDelete(v.id)} className="px-6 bg-red-900/20 border border-red-900/50 hover:bg-red-900/40 p-4 rounded-xl text-red-500 font-bold transition-all">حذف</button>
            </div>
        </div>
    </div>
  );
};

export default AdminDashboard;
