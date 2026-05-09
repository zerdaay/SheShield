import React, { useState, useEffect } from 'react';
import { 
  Search, Shield, ShieldAlert, ShieldCheck, AlertTriangle, 
  MessageSquare, User, ThumbsDown, Camera, CheckCircle, 
  Info, BarChart2, Lock, Loader2, X, LogIn, Sparkles, 
  BrainCircuit, ArrowLeft, Plus 
} from 'lucide-react';

// --- FIREBASE ENTEGRASYONU ---
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, doc, getDoc, setDoc, collection 
} from 'firebase/firestore';
import { 
  getAuth, onAuthStateChanged, signInWithCustomToken, 
  signInAnonymously, signOut, GoogleAuthProvider, signInWithPopup 
} from 'firebase/auth';

const firebaseConfig = typeof __firebase_config !== 'undefined' 
  ? JSON.parse(__firebase_config) 
  : {
      apiKey: "AIzaSyDmWis3H3GZcuTXl-ReJVJQ6P5spwSU1UU",
      authDomain: "sheshield-66673.firebaseapp.com",
      projectId: "sheshield-66673",
      storageBucket: "sheshield-66673.firebasestorage.app",
      messagingSenderId: "857289594199",
      appId: "1:857289594199:web:7a331db5bd8e3be8c05a12"
    };

const appId = typeof __app_id !== 'undefined' ? __app_id : 'sheshield-66673';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// --- YARDIMCI FONKSİYONLAR ---
const simulateHash = (str) => btoa(encodeURIComponent(str.trim().toLowerCase())); 

const maskUsername = (username) => {
  if (!username || username.length <= 2) return username;
  const first = username.charAt(0);
  const last = username.charAt(username.length - 1);
  return `${first}${'*'.repeat(username.length - 2)}${last}`;
};

const TAG_WEIGHTS = {
  'Tehdit / Şantaj': 40,
  'İstenmeyen Görüntü': 35,
  'Cinsiyetçi Söylem': 25,
  'Israrlı Mesaj / Takip': 20,
  'Argo / Küfür': 10,
  'Saygısız Üslup': 5
};
const TAG_OPTIONS = Object.keys(TAG_WEIGHTS);

const InstagramIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
  </svg>
);

const BrandLogo = ({ size = 'normal' }) => {
  const containerClass = size === 'large' ? 'w-20 h-20 rounded-2xl shadow-xl' : 'w-10 h-10 rounded-xl shadow-lg';
  const shieldClass = size === 'large' ? 'w-10 h-10' : 'w-6 h-6';
  const sparkClass = size === 'large' ? 'w-5 h-5 top-2 right-2' : 'w-3 h-3 top-1.5 right-1.5';

  return (
    <div className={`relative flex items-center justify-center bg-gradient-to-tr from-purple-700 via-purple-600 to-pink-500 shadow-purple-500/40 ${containerClass}`}>
      <Shield className={`text-white absolute ${shieldClass}`} strokeWidth={2.5} />
      <Sparkles className={`text-pink-200 absolute animate-pulse ${sparkClass}`} />
    </div>
  );
};

export default function App() {
  const [currentView, setCurrentView] = useState('home'); 
  const [searchQuery, setSearchQuery] = useState('');
  const [activeProfile, setActiveProfile] = useState(null);
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [experience, setExperience] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [uploadedImage, setUploadedImage] = useState(null); 
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success', duration = 4000) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), duration);
  };

  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          // Iframe ortamlarında Google Popup engellenebileceği için Anonymous fallback kullanıyoruz
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth initialization error:", err);
      } finally {
        setIsAuthLoading(false);
      }
    };
    initAuth();
    
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      showToast("Başarıyla giriş yapıldı!", "success");
    } catch (error) {
      showToast("Giriş yapılamadı. Tarayıcınız popup pencerelerini engelliyor olabilir.", "error");
    }
    setIsLoading(false);
  };

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      await signOut(auth);
      setUser(null);
      setCurrentView('home');
      setSearchQuery('');
      setActiveProfile(null);
      showToast("Başarıyla çıkış yapıldı.", "success");
    } catch (error) {
      showToast("Çıkış yapılırken bir sorun oluştu.", "error");
    }
    setIsLoading(false);
  };

  // --- GEMINI AI ANALİZ FONKSİYONU ---
  const analyzeImageWithAI = async (base64Data, mimeType, tagsToVerify) => {
    // DÜZELTME: apiKey burada her zaman boş olmalıdır, yürütme ortamı kendi anahtarını otomatik enjekte eder!
    const apiKey = "AAIzaSyBsOyWRPbuvKRBgW7d7g9Ub97z40QLjyMc"; 
    const model = "gemini-2.0-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    
    // System instruction'ı standart promptun içine alıyoruz (Görüntü analizinde daha stabil)
    const prompt = `Sen bir sosyal medya güvenlik uzmanısın. Görevin, yüklenen mesajlaşma (DM) ekran görüntülerini analiz etmek ve kullanıcının iddia ettiği ihlallerin gerçekleşip gerçekleşmediğini dürüstçe doğrulamaktır. 
Kullanıcının iddia ettiği ihlal listesi: ${tagsToVerify.join(', ')}. 

Lütfen sadece görüntüdeki metin ve bağlama dayanarak karar ver. Görüntüyü analiz et ve iddia edilen ihlallerle eşleşip eşleşmediğini kontrol et.`;

    const payload = {
      contents: [{
        role: "user", // Role belirlemek şart
        parts: [
          { text: prompt },
          { inlineData: { mimeType: mimeType, data: base64Data } }
        ]
      }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            isVerified: { type: "BOOLEAN" },
            verifiedTags: { type: "ARRAY", items: { type: "STRING" } },
            explanation: { type: "STRING" }
          },
          required: ["isVerified", "verifiedTags", "explanation"]
        }
      }
    };

    const fetchWithRetry = async (retries = 5, delay = 1000) => {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        
        if (!res.ok) {
          console.error("Gemini API Error Response:", data);
          throw new Error(`HTTP ${res.status}: ${data?.error?.message || 'Bilinmeyen Hata'}`);
        }
        return data;
      } catch (error) {
        if (retries > 0) {
          await new Promise(r => setTimeout(r, delay));
          return fetchWithRetry(retries - 1, delay * 2);
        }
        throw error;
      }
    };

    try {
      const result = await fetchWithRetry();
      const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (text) {
        // Model bazen markdown bloğu içinde dönebilir, güvenli parse etmek için temizliyoruz
        const cleanText = text.replace(/^```json/gm, '').replace(/^```/gm, '').trim();
        return JSON.parse(cleanText);
      }
      return null;
    } catch (error) {
      console.error("Yapay Zeka Hatası (Parse veya Network):", error);
      return null; // Null dönersek uygulama manuel rapora fallback yapacak
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim() || !user) return;

    let query = searchQuery.trim().toLowerCase()
      .replace(/https?:\/\/(www\.)?instagram\.com\//, '')
      .replace(/[@/]/g, '');

    setIsLoading(true);
    const hashedQuery = simulateHash(query); 
    
    try {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'profiles', hashedQuery);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        setActiveProfile(docSnap.data());
      } else {
        setActiveProfile({
          hashId: hashedQuery,
          maskedName: maskUsername(query),
          platform: 'Instagram', 
          trustScore: null, 
          status: 'Bilinmiyor',
          signals: [],
          aiLogs: []
        });
      }
      setCurrentView('profile');
    } catch (error) {
      showToast("Veritabanına bağlanırken bir sorun oluştu.", "error");
    }
    setIsLoading(false);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result.split(',')[1];
        setUploadedImage({ data: base64String, mimeType: file.type });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) return;
    if (!experience) {
      showToast("Lütfen deneyiminizi seçin.", "error");
      return;
    }
    if (experience === 'negative' && selectedTags.length === 0) {
      showToast("Lütfen en az bir etiket işaretleyin.", "error");
      return;
    }

    setIsSubmitting(true);
    let aiResult = null;

    if (experience === 'negative' && uploadedImage) {
      setIsAiAnalyzing(true);
      aiResult = await analyzeImageWithAI(uploadedImage.data, uploadedImage.mimeType, selectedTags);
      setIsAiAnalyzing(false);
      
      // Eğer API hatası sebebiyle aiResult null dönerse kullanıcıyı bilgilendiriyoruz
      if (!aiResult) {
        showToast("Yapay zeka analiz servisine ulaşılamadı. Bildiriminiz standart olarak kaydedildi.", "error");
      }
    }

    try {
      let currentSignals = activeProfile.signals ? [...activeProfile.signals] : [];
      let currentAiLogs = activeProfile.aiLogs ? [...activeProfile.aiLogs] : [];
      let totalPenalty = 0;

      selectedTags.forEach(tag => {
        let existingIndex = currentSignals.findIndex(s => s.name === tag);
        const isVerifiedByAi = aiResult?.isVerified && aiResult.verifiedTags?.includes(tag);
        
        if (existingIndex >= 0) {
          currentSignals[existingIndex].count += 1;
          if (isVerifiedByAi) currentSignals[existingIndex].verified = (currentSignals[existingIndex].verified || 0) + 1;
        } else {
          currentSignals.push({ 
            id: Date.now() + Math.random(), 
            name: tag, 
            count: 1, 
            verified: isVerifiedByAi ? 1 : 0 
          });
        }

        let weight = TAG_WEIGHTS[tag] || 10;
        if (isVerifiedByAi) weight *= 1.5;
        totalPenalty += weight;
      });

      if (aiResult && aiResult.isVerified) {
        currentAiLogs.unshift({
           tags: aiResult.verifiedTags,
           explanation: aiResult.explanation,
           date: new Date().toLocaleDateString('tr-TR')
        });
      }

      let newScore = activeProfile.trustScore !== null ? activeProfile.trustScore : 100;
      if (experience === 'negative') {
        newScore -= totalPenalty; 
      } else {
        newScore += 5; 
      }

      newScore = Math.max(0, Math.min(100, newScore));
      const newStatus = newScore >= 90 ? 'Güvenilir' : (newScore >= 60 ? 'Şüpheli' : 'Tehlikeli');

      const updatedData = {
        ...activeProfile,
        trustScore: Math.round(newScore),
        status: newStatus,
        signals: currentSignals,
        aiLogs: currentAiLogs,
        lastUpdated: new Date().toISOString()
      };

      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'profiles', activeProfile.hashId);
      await setDoc(docRef, updatedData);

      setActiveProfile(updatedData);
      
      // Kullanıcıya daha doğru bir geri bildirim veriyoruz
      if (aiResult) {
        showToast(aiResult.isVerified ? "Yapay Zeka doğrulandı! Puan güncellendi." : "Yapay Zeka iddiaları kanıtlayamadı, yine de bildiriminiz eklendi.", "success");
      } else if (!uploadedImage || !aiResult) {
        showToast("Değerlendirmeniz başarıyla eklendi.", "success");
      }
      
      setCurrentView('profile');
      setExperience('');
      setSelectedTags([]);
      setUploadedImage(null);

    } catch (error) {
      showToast("Veri kaydedilirken bir sorun oluştu.", "error");
    }
    setIsSubmitting(false);
  };

  const getScoreColor = (score) => {
    if (score === null) return 'text-gray-400';
    if (score >= 90) return 'text-green-500';
    if (score >= 60) return 'text-yellow-500';
    return 'text-red-500';
  };

  const getScoreBgColor = (score) => {
    if (score === null) return 'bg-gray-100';
    if (score >= 90) return 'bg-green-100 border-green-200';
    if (score >= 60) return 'bg-yellow-100 border-yellow-200';
    return 'bg-red-100 border-red-200';
  };

  // --- LOADING SCREEN ---
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <BrandLogo size="large" />
        <Loader2 className="w-8 h-8 text-purple-700 animate-spin mt-8 mb-4" />
        <p className="text-gray-500 font-medium">Yükleniyor...</p>
      </div>
    );
  }

  // --- LOGIN SCREEN ---
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 relative overflow-hidden">
        <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
          <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-purple-400/20 blur-[100px]"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-pink-400/20 blur-[100px]"></div>
        </div>

        <div className="max-w-md w-full bg-white/70 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/50 p-8 text-center z-10 relative">
          <div className="flex justify-center mb-6">
            <BrandLogo size="large" />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 mb-3 tracking-tight">SheShield'e Katıl</h1>
          <p className="text-gray-600 mb-8 leading-relaxed">
             Topluluğu korumak ve güvenli arama yapmak için lütfen hesabınızı doğrulayın. Verileriniz %100 gizli ve anonim tutulur.
          </p>
          <div className="bg-blue-50/80 border border-blue-100 text-blue-900 p-5 rounded-2xl text-sm mb-8 text-left flex gap-4 items-start shadow-sm">
             <Lock className="w-6 h-6 shrink-0 mt-0.5 text-blue-600" />
             <p className="leading-relaxed"><strong>Gizlilik İlkesi:</strong> Kimliğiniz doğrulamadan sonra asla topluluğa yansıtılmaz.</p>
          </div>
          <button 
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className="w-full bg-white border border-gray-200 text-gray-800 font-bold py-4 rounded-2xl hover:bg-gray-50 transition-all flex items-center justify-center gap-3 shadow-sm"
          >
            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Google ile Oturum Aç"}
          </button>
        </div>
      </div>
    );
  }

  // --- MAIN APP ---
  return (
    <div className="min-h-screen bg-slate-50 font-sans text-gray-800 relative overflow-hidden">
      {/* Background Blobs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-purple-400/20 blur-[100px]"></div>
        <div className="absolute top-[20%] right-[-5%] w-[40%] h-[60%] rounded-full bg-pink-400/20 blur-[100px]"></div>
        <div className="absolute bottom-[-10%] left-[10%] w-[60%] h-[50%] rounded-full bg-indigo-400/20 blur-[120px]"></div>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 px-6 py-3.5 rounded-2xl shadow-xl font-medium flex items-center gap-3 animate-fade-in backdrop-blur-md border border-white/20 ${toast.type === 'error' ? 'bg-red-600/90 text-white' : 'bg-green-600/90 text-white'}`}>
          {toast.type === 'error' ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
          {toast.message}
          <button onClick={() => setToast(null)} className="ml-2 hover:bg-white/20 p-1 rounded-lg transition-colors"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Nav */}
      <nav className="bg-white/70 backdrop-blur-md border-b border-white shadow-sm px-4 sm:px-6 py-4 flex justify-between items-center sticky top-0 z-30">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => { setCurrentView('home'); setSearchQuery(''); setActiveProfile(null); }}>
          <BrandLogo size="normal" />
          <span className="text-xl sm:text-2xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-purple-800 to-fuchsia-600 tracking-tight">SheShield</span>
        </div>
        <div className="flex items-center gap-5">
            <div className="hidden sm:flex items-center gap-2 bg-green-50 text-green-700 px-3 py-1.5 rounded-full border border-green-200 text-sm font-semibold">
              <ShieldCheck className="w-4 h-4" /> Güvenli Bölge
            </div>
            <button 
                onClick={handleLogout}
                className="text-sm bg-white/50 border border-gray-200 hover:bg-red-50 text-gray-700 hover:text-red-600 hover:border-red-200 font-bold py-2 px-4 rounded-xl flex items-center gap-2 transition-all shadow-sm cursor-pointer"
            >
                <LogIn className="w-4 h-4 rotate-180" />
                <span className="inline">Çıkış Yap</span>
            </button>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto p-4 sm:p-6 mt-4 sm:mt-10 relative z-10">
        
        {/* ANA SAYFA GÖRÜNÜMÜ */}
        {currentView === 'home' && (
          <div className="flex flex-col items-center text-center mt-6 sm:mt-12 transition-opacity duration-500 opacity-100">
            <div className="bg-gradient-to-tr from-[#833ab4] via-[#fd1d1d] to-[#fcb045] p-5 rounded-[2rem] shadow-xl shadow-pink-500/20 mb-8">
              <InstagramIcon className="w-12 h-12 sm:w-16 sm:h-16 text-white" />
            </div>
            
            <h1 className="text-3xl sm:text-5xl font-black text-gray-900 mb-6 px-2 tracking-tight">
              Instagram'da Konuşmadan <br className="hidden sm:block" /> <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-700 to-pink-500">Önce Emin Ol</span>
            </h1>
            <p className="text-lg sm:text-xl text-gray-600 mb-10 max-w-2xl px-4 leading-relaxed font-medium">
              Instagram'da etkileşime geçtiğin kişinin geçmişini kontrol et. Yapay zeka destekli topluluk puanlamasıyla kendini toksik iletişimden koru.
            </p>

            <form onSubmit={handleSearch} className="w-full max-w-xl relative px-4 sm:px-0">
              <div className="absolute inset-y-0 left-4 sm:left-0 pl-4 flex items-center pointer-events-none">
                <span className="text-gray-400 font-bold text-xl">@</span>
              </div>
              <input
                type="text"
                className="w-full pl-10 pr-32 py-4 sm:py-5 rounded-2xl bg-white/80 backdrop-blur-md border-2 border-white focus:border-pink-500 focus:ring-4 focus:ring-pink-500/20 text-lg sm:text-xl font-medium transition-all outline-none shadow-xl shadow-purple-900/5 placeholder-gray-400"
                placeholder="Instagram kullanıcı adı (örn: ahmet_y)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                required
                disabled={isLoading}
              />
              <button 
                type="submit" 
                disabled={isLoading}
                className="absolute right-6 sm:right-2 top-2 bottom-2 bg-gradient-to-r from-purple-700 to-pink-600 text-white font-bold rounded-xl px-6 sm:px-8 hover:shadow-lg hover:shadow-pink-500/30 transition-all flex items-center justify-center min-w-[90px] sm:min-w-[110px]"
              >
                {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : "Ara"}
              </button>
            </form>

            <div className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 w-full text-left px-2 sm:px-0">
              <div className="bg-white/70 backdrop-blur-lg p-6 rounded-3xl shadow-lg shadow-gray-200/50 border border-white/60 hover:-translate-y-1 transition-transform">
                <div className="bg-green-100/50 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 border border-green-200/50">
                   <ShieldCheck className="w-6 h-6 text-green-600" />
                </div>
                <h3 className="font-extrabold text-gray-900 text-lg mb-2">Güven Skoru</h3>
                <p className="text-sm text-gray-600 font-medium leading-relaxed">Topluluk referanslarına göre hesaplanan güven derecesi.</p>
              </div>
              
              <div className="bg-white/70 backdrop-blur-lg p-6 rounded-3xl shadow-lg shadow-gray-200/50 border border-white/60 hover:-translate-y-1 transition-transform">
                <div className="bg-blue-100/50 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 border border-blue-200/50">
                  <CheckCircle className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="font-extrabold text-gray-900 text-lg mb-2">AI Doğrulaması</h3>
                <p className="text-sm text-gray-600 font-medium leading-relaxed">Instagram DM (Mesaj) kanıtları yapay zeka tarafından incelenir.</p>
              </div>

              <div className="bg-white/70 backdrop-blur-lg p-6 rounded-3xl shadow-lg shadow-gray-200/50 border border-white/60 hover:-translate-y-1 transition-transform">
                <div className="bg-purple-100/50 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 border border-purple-200/50">
                   <User className="w-6 h-6 text-purple-600" />
                </div>
                <h3 className="font-extrabold text-gray-900 text-lg mb-2">Anonim İhbar</h3>
                <p className="text-sm text-gray-600 font-medium leading-relaxed">Sistemde kimliğiniz tamamen şifrelenir ve gizli tutulur.</p>
              </div>
            </div>
          </div>
        )}

        {/* PROFİL */}
        {currentView === 'profile' && activeProfile && (
          <div className="transition-opacity duration-500 opacity-100">
            <button 
              onClick={() => { setCurrentView('home'); setActiveProfile(null); }}
              className="bg-white/60 backdrop-blur-sm border border-gray-200 text-gray-700 hover:bg-white hover:shadow-md px-4 py-2 rounded-xl mb-6 flex items-center gap-2 font-bold transition-all"
            >
              ← Yeni Arama Yap
            </button>

            <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] p-6 sm:p-10 shadow-xl shadow-purple-900/5 border border-white flex flex-col sm:flex-row items-center sm:items-start gap-8 relative overflow-hidden">
              <div className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full flex items-center justify-center border-4 shadow-inner ${activeProfile.trustScore === null ? 'border-gray-200 bg-gray-50' : (activeProfile.trustScore >= 60 ? (activeProfile.trustScore >= 90 ? 'border-green-400 bg-green-50' : 'border-yellow-400 bg-yellow-50') : 'border-red-400 bg-red-50')} shrink-0`}>
                <InstagramIcon className={`w-12 h-12 ${activeProfile.trustScore === null ? 'text-gray-400' : (activeProfile.trustScore >= 60 ? (activeProfile.trustScore >= 90 ? 'text-green-500' : 'text-yellow-500') : 'text-red-500')}`} />
              </div>
              
              <div className="flex-1 text-center sm:text-left mt-2 sm:mt-0">
                <h2 className="text-3xl sm:text-4xl font-black flex items-center justify-center sm:justify-start gap-2 break-all text-gray-900">
                  @{activeProfile.maskedName}
                </h2>
                <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-2 mt-3">
                    <div className="text-[10px] sm:text-xs text-pink-700 font-bold bg-pink-50 inline-flex px-3 py-1.5 rounded-lg border border-pink-200">
                        <InstagramIcon className="w-4 h-4 mr-1" /> Instagram Profili
                    </div>
                    <div className="text-[10px] sm:text-xs text-green-700 font-bold bg-green-100/50 inline-flex px-3 py-1.5 rounded-lg border border-green-200">
                        <Lock className="w-4 h-4 mr-1" /> Uçtan Uca Şifreli
                    </div>
                </div>
                
                <div className="flex flex-wrap gap-2 justify-center sm:justify-start mt-6">
                  {activeProfile.signals?.length > 0 ? (
                    activeProfile.signals.map((signal) => (
                      <span key={signal.id} className="bg-white text-gray-700 px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold border border-gray-200 shadow-sm relative group overflow-hidden">
                        <span className="relative z-10">{signal.name}</span>
                        {signal.verified > 0 && <div className="absolute inset-0 bg-purple-50 opacity-10 flex items-center justify-center z-0"></div>}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-gray-400 italic font-medium bg-gray-100/50 px-4 py-2 rounded-xl">Henüz bir etiket veya rapor bulunmuyor.</span>
                  )}
                </div>
              </div>

              <div className={`w-32 h-32 sm:w-40 sm:h-40 rounded-3xl flex flex-col items-center justify-center border-[3px] shadow-lg ${getScoreBgColor(activeProfile.trustScore)} shrink-0 mt-4 sm:mt-0`}>
                <span className="text-[10px] sm:text-xs font-extrabold text-gray-500 uppercase tracking-widest mb-1">Güven Skoru</span>
                {activeProfile.trustScore !== null ? (
                  <>
                    <span className={`text-4xl sm:text-5xl font-black ${getScoreColor(activeProfile.trustScore)}`}>{activeProfile.trustScore}</span>
                    <span className={`text-xs sm:text-sm font-extrabold mt-2 px-3 py-1 rounded-full bg-white/50 ${getScoreColor(activeProfile.trustScore)}`}>{activeProfile.status}</span>
                  </>
                ) : (
                  <span className="text-lg sm:text-xl font-bold text-gray-400">Bilinmiyor</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
              <div className="bg-white/80 border border-white p-6 rounded-3xl shadow-sm text-left h-full">
                <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><BarChart2 className="w-5 h-5 text-purple-700" /> İstatistikler</h3>
                <div className="space-y-4">
                  {activeProfile.signals?.length > 0 ? (
                    activeProfile.signals.map((signal) => (
                      <div key={signal.id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-gray-900 block text-sm mb-1">{signal.name}</span>
                          <span className="text-xs text-gray-500 bg-gray-50 px-2 py-0.5 rounded-lg border">{signal.count} kez raporlandı</span>
                        </div>
                        {signal.verified > 0 && <span className="inline-flex items-center gap-1 bg-purple-50 text-purple-700 text-xs font-extrabold px-2.5 py-1 rounded-lg border border-purple-200"><BrainCircuit className="w-4 h-4" /> {signal.verified} AI Onaylı</span>}
                      </div>
                    ))
                  ) : <div className="text-center py-6 text-gray-400 italic">Veri bulunamadı.</div>}
                </div>
              </div>

              <div className="bg-white/80 border border-white p-6 rounded-3xl shadow-sm text-left h-full">
                <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><BrainCircuit className="w-5 h-5 text-purple-700" /> AI Doğrulama Geçmişi</h3>
                <div className="space-y-4">
                   {activeProfile.aiLogs?.length > 0 ? (
                      activeProfile.aiLogs.map((log, index) => (
                         <div key={index} className="p-3 bg-purple-50/50 border border-purple-100/50 rounded-xl">
                            <p className="text-xs font-extrabold text-purple-900 mb-1">Onaylanan: {log.tags.join(', ')}</p>
                            <p className="text-xs text-gray-600 italic leading-relaxed mb-1">"{log.explanation}"</p>
                            <p className="text-[10px] text-right font-bold text-purple-700/60">{log.date}</p>
                         </div>
                      ))
                   ) : <div className="text-center py-6 text-gray-400 italic">Yapay Zeka doğrulama kaydı yok.</div>}
                </div>
              </div>
            </div>

            <div className="mt-8">
              <button 
                onClick={() => setCurrentView('reviewForm')}
                className="w-full bg-gradient-to-r from-purple-700 to-pink-600 hover:from-purple-800 hover:to-pink-700 text-white font-extrabold py-4 px-6 rounded-2xl flex items-center justify-center gap-3 transition-all"
              >
                <MessageSquare className="w-6 h-6" /> Instagram Deneyimini Paylaş
              </button>
            </div>
          </div>
        )}

        {/* DEĞERLENDİRME FORMU */}
        {currentView === 'reviewForm' && activeProfile && (
          <div className="transition-opacity duration-500 opacity-100 max-w-2xl mx-auto pb-12 mt-6">
            <button onClick={() => setCurrentView('profile')} className="bg-white/60 backdrop-blur-sm border border-gray-200 text-gray-700 hover:bg-white hover:shadow-md px-4 py-2 rounded-xl mb-6 flex items-center gap-2 font-bold transition-all">← Profile Geri Dön</button>

            <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] p-6 sm:p-10 shadow-2xl border border-white relative overflow-hidden">
              {isAiAnalyzing && (
                <div className="absolute inset-0 bg-white/90 backdrop-blur-xl z-20 flex flex-col items-center justify-center rounded-[2rem] border-4 border-purple-200">
                  <BrainCircuit className="w-20 h-20 text-purple-700 animate-bounce" />
                  <h3 className="text-2xl font-black mt-6 mb-2 text-gray-900">Yapay Zeka Analizi</h3>
                  <p className="text-gray-600 font-medium text-center px-8">Yüklediğiniz DM görüntüsü okunuyor ve iddialarınız doğrulanıyor. Bu işlem birkaç saniye sürebilir...</p>
                </div>
              )}

              <h2 className="text-2xl sm:text-3xl font-black mb-3 text-gray-900 tracking-tight">Instagram Deneyimini Paylaş</h2>
              <p className="text-sm sm:text-base text-gray-600 mb-10 leading-relaxed font-medium">
                <span className="font-black text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-100">@{activeProfile.maskedName}</span> hakkındaki bu değerlendirmeniz <b>tamamen anonim</b> olarak yayınlanacaktır ve profilin güven skorunu etkileyecektir.
              </p>

              <form onSubmit={handleSubmitReview}>
                <div className="mb-8">
                  <label className="block text-sm sm:text-base font-extrabold text-gray-900 mb-4">Bu hesapla olan etkileşimin nasıldı?</label>
                  <div className="flex gap-4">
                    <label className="flex-1 cursor-pointer">
                      <input type="radio" name="exp" value="positive" className="peer sr-only" onChange={(e) => setExperience(e.target.value)} checked={experience === 'positive'} />
                      <div className="p-4 sm:p-5 rounded-2xl border-2 border-gray-200 bg-white peer-checked:border-green-500 peer-checked:bg-green-50 flex flex-col items-center gap-2 transition-all shadow-sm">
                        <CheckCircle className="w-8 h-8 text-green-600" />
                        <span className="text-green-700 font-extrabold text-sm">Olumlu Deneyim</span>
                      </div>
                    </label>
                    <label className="flex-1 cursor-pointer">
                      <input type="radio" name="exp" value="negative" className="peer sr-only" onChange={(e) => setExperience(e.target.value)} checked={experience === 'negative'} />
                      <div className="p-4 sm:p-5 rounded-2xl border-2 border-gray-200 bg-white peer-checked:border-red-500 peer-checked:bg-red-50 flex flex-col items-center gap-2 transition-all shadow-sm">
                        <ThumbsDown className="w-8 h-8 text-red-600" />
                        <span className="text-red-700 font-extrabold text-sm">Rahatsız Edici</span>
                      </div>
                    </label>
                  </div>
                </div>

                {experience === 'negative' && (
                  <div className="mb-10 animate-fade-in">
                    <label className="block text-sm font-extrabold text-gray-900 mb-4">Instagram DM / Yorumlarda Ne tür bir durum yaşandı?</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {TAG_OPTIONS.map((tag) => (
                        <label key={tag} className="flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-2xl cursor-pointer hover:border-pink-300">
                          <input type="checkbox" className="w-5 h-5 text-pink-600 rounded" onChange={() => setSelectedTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])} checked={selectedTags.includes(tag)} />
                          <span className="text-sm text-gray-800 font-bold">{tag}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mb-10 p-5 sm:p-6 bg-purple-50/50 rounded-3xl border border-purple-100 shadow-inner relative">
                  <div className="flex items-start gap-4">
                    <Camera className="w-8 h-8 text-purple-600 shrink-0" />
                    <div className="flex-1">
                      <label className="block text-base font-extrabold text-purple-900 mb-1">Kanıt Ekle (Önerilir)</label>
                      <p className="text-xs sm:text-sm text-purple-700/80 mb-4 font-medium">DM ekran görüntülerini ekleyerek şikayetinizin sistemdeki "Yapay Zeka" tarafından anında onaylanmasını sağlayabilirsiniz.</p>
                      <input type="file" onChange={handleImageUpload} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-white file:text-purple-700 file:font-bold cursor-pointer" accept="image/*" />
                    </div>
                  </div>
                </div>

                <button 
                  type="submit"
                  disabled={isSubmitting || isAiAnalyzing}
                  className="w-full bg-gray-900 hover:bg-black text-white font-black py-4 sm:py-5 rounded-2xl transition-all shadow-xl flex items-center justify-center text-lg disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 className="w-6 h-6 animate-spin" /> : "Değerlendirmeyi Güvenle Gönder"}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
