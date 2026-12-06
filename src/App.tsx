import React, { useState, useEffect, Component } from 'react';
import { 
  Users, DoorOpen, CreditCard, Settings, LogOut, 
  CheckCircle, XCircle, Fingerprint, Activity, FileText, Plus, Edit, Trash2, RefreshCcw, 
  Save, ShieldCheck, History, Cpu, Wifi, TrendingUp, TrendingDown, AlertCircle, 
  Home, Calendar, UserCheck, Receipt, Phone, Clock,
  BarChart3, Printer, Search, Wallet, FileSpreadsheet, Download,
  Smartphone, Banknote, User, Mail, MapPin, UserPlus, Lock, Unlock, X, Sparkles,
  MessageSquare, Send, Menu, Scale, Camera, Image as ImageIcon, FileCheck, ExternalLink, Upload,
  Eye, EyeOff, ZoomIn
} from 'lucide-react';
import axios from 'axios';

const DEFAULT_KOS_RULES = `PASAL 1: KETENTUAN UMUM & IDENTITAS PENGHUNI
1. Setiap calon penghuni wajib melengkapi identitas asli (Foto Wajah terbaru, Foto e-KTP, dan Foto Kartu Keluarga) melalui menu Profil Saya.
2. Kamar kos hanya diperuntukkan bagi penghuni yang terdaftar dan tidak diperkenankan memindahtangankan kunci atau akses sidik jari kepada pihak lain.

PASAL 2: PEMBAYARAN SEWA & JATUH TEMPO
1. Pembayaran sewa kamar dilakukan setiap bulan sesuai tanggal jatuh tempo masing-masing penghuni melalui sistem QRIS SmartKos atau pembayaran tunai ke pengelola.
2. Keterlambatan pembayaran melewati tanggal jatuh tempo akan mengakibatkan sistem akses pintu biometrik (sidik jari) terkunci secara otomatis hingga tagihan dilunasi.

PASAL 3: JAM MALAM, TAMU & KETERTIBAN
1. Batas waktu berkunjung tamu adalah pukul 22.00 WIB. Tamu dilarang menginap tanpa izin tertulis dari pengelola kos.
2. Tamu lawan jenis dilarang masuk ke dalam kamar kos dalam keadaan pintu tertutup.
3. Penghuni wajib menjaga ketenangan dan tidak menimbulkan kebisingan yang mengganggu penghuni lain, terutama di atas pukul 22.00 WIB.

PASAL 4: KEBERSIHAN, FASILITAS & LISTRIK
1. Penghuni wajib menjaga kebersihan kamar masing-masing serta area bersama (lorong, teras, tempat parkir).
2. Sampah wajib dibuang pada tempat yang telah disediakan secara terbungkus rapi.
3. Matikan AC, lampu, dan peralatan elektronik saat meninggalkan kamar demi keamanan dan penghematan energi.

PASAL 5: LARANGAN KERAS & SANKSI
1. Dilarang keras membawa, menyimpan, atau menggunakan narkoba, minuman keras, senjata tajam/api, serta melakukan tindakan asusila maupun perjudian di lingkungan kos.
2. Dilarang memelihara hewan peliharaan di dalam kamar kos tanpa izin pengelola.
3. Pelanggaran terhadap Pasal 5 akan dikenakan sanksi pengeluaran secara sepihak tanpa pengembalian uang sewa.`;

// Helper kompresi gambar otomatis di browser agar upload dokumen KTP/Wajah/KK cepat, ringan, dan anti-gagal
const compressImageToBase64 = (file: File, maxWidth = 800, quality = 0.72): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(event.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Gagal memproses file gambar'));
      img.src = event.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsDataURL(file);
  });
};

interface RuleCardItem {
  badge: string;
  title: string;
  points: string[];
}

// Memecah teks Undang-Undang & Peraturan Kos menjadi kartu-kartu pasal yang rapi & mobile-friendly
const parseKosRulesToCards = (rawText: string): RuleCardItem[] => {
  const text = (rawText || DEFAULT_KOS_RULES).trim();
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const cards: RuleCardItem[] = [];
  let current: RuleCardItem | null = null;

  for (const line of lines) {
    const pasalMatch = line.match(/^(PASAL\s+\d+)\s*[:\-–.]?\s*(.*)$/i);
    if (pasalMatch) {
      if (current) cards.push(current);
      current = {
        badge: pasalMatch[1].toUpperCase(),
        title: pasalMatch[2].trim() || 'Ketentuan Tata Tertib',
        points: []
      };
    } else {
      if (!current) {
        current = {
          badge: `KETENTUAN ${cards.length + 1}`,
          title: 'Peraturan Umum Kos',
          points: []
        };
      }
      current.points.push(line.replace(/^\d+[\.\)]\s*/, ''));
    }
  }
  if (current) cards.push(current);
  return cards;
};

class ErrorBoundary extends Component<{children: React.ReactNode}, {hasError: boolean, error: string}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: '' };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true, error: error?.message || 'Terjadi gangguan sistem' };
  }
  componentDidCatch(error: any, info: any) {
    console.error("SmartKos Crash Prevented:", error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
          <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center border border-slate-200">
            <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle size={32} />
            </div>
            <h2 className="text-xl font-black text-slate-800 mb-2">Terjadi Gangguan Tampilan</h2>
            <p className="text-xs text-slate-500 mb-4 font-mono bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-left overflow-auto max-h-24">
              {this.state.error}
            </p>
            <button 
              onClick={() => {
                localStorage.removeItem('smartkos_view');
                window.location.reload();
              }}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm shadow-md transition cursor-pointer"
            >
              Segarkan & Pulihkan Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const renderPaymentBadge = (methodRaw: string, onEditClick?: () => void) => {
  const method = (methodRaw || 'QRIS').trim();
  const mUpper = method.toUpperCase();

  let badgeContent = null;

  if (mUpper.includes('DANA')) {
    badgeContent = (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-sky-50 text-sky-700 border border-sky-300 inline-flex items-center shadow-xs">
        <span className="w-2 h-2 rounded-full bg-sky-500 mr-1.5"></span>
        QRIS DANA
      </span>
    );
  } else if (mUpper.includes('GOPAY')) {
    badgeContent = (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-50 text-emerald-700 border border-emerald-300 inline-flex items-center shadow-xs">
        <span className="w-2 h-2 rounded-full bg-emerald-500 mr-1.5 animate-pulse"></span>
        QRIS GoPay
      </span>
    );
  } else if (mUpper.includes('BCA')) {
    badgeContent = (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-blue-50 text-blue-700 border border-blue-300 inline-flex items-center shadow-xs">
        <Smartphone size={12} className="mr-1 text-blue-600" />
        QRIS BCA
      </span>
    );
  } else if (mUpper.includes('SHOPEE') || mUpper.includes('SPAY')) {
    badgeContent = (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-orange-50 text-orange-700 border border-orange-300 inline-flex items-center shadow-xs">
        <span className="w-2 h-2 rounded-full bg-orange-500 mr-1.5"></span>
        QRIS ShopeePay
      </span>
    );
  } else if (mUpper.includes('OVO')) {
    badgeContent = (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-purple-50 text-purple-700 border border-purple-300 inline-flex items-center shadow-xs">
        <span className="w-2 h-2 rounded-full bg-purple-500 mr-1.5"></span>
        QRIS OVO
      </span>
    );
  } else if (mUpper.includes('MANDIRI') || mUpper.includes('LIVIN')) {
    badgeContent = (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-indigo-50 text-indigo-700 border border-indigo-300 inline-flex items-center shadow-xs">
        <Smartphone size={12} className="mr-1 text-indigo-600" />
        QRIS Mandiri
      </span>
    );
  } else if (mUpper.includes('BRI') || mUpper.includes('BRIMO')) {
    badgeContent = (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-cyan-50 text-cyan-700 border border-cyan-300 inline-flex items-center shadow-xs">
        <Smartphone size={12} className="mr-1 text-cyan-600" />
        QRIS BRI
      </span>
    );
  } else if (mUpper.includes('TUNAI') || mUpper.includes('MANUAL')) {
    badgeContent = (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-300 inline-flex items-center shadow-xs">
        <Banknote size={12} className="mr-1 text-amber-600" />
        Tunai / Manual
      </span>
    );
  } else {
    badgeContent = (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300 inline-flex items-center">
        <Smartphone size={12} className="mr-1 text-slate-500" />
        {method.toUpperCase().startsWith('QRIS') ? method : `QRIS ${method}`}
      </span>
    );
  }

  if (onEditClick) {
    return (
      <button 
        type="button" 
        onClick={onEditClick}
        className="group inline-flex items-center gap-1.5 hover:opacity-85 transition cursor-pointer text-left"
        title="Klik untuk ubah channel pembayaran"
      >
        {badgeContent}
        <Edit size={12} className="text-slate-400 group-hover:text-blue-600 transition" />
      </button>
    );
  }

  return badgeContent;
};

const formatDateSafe = (dateVal: any) => {
  if (!dateVal) return '-';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch (e) {
    return '-';
  }
};

const formatDueDate = (dateVal: any) => {
  if (!dateVal) return '-';
  return formatDateSafe(dateVal);
};

// Evaluasi status pembayaran kamar berdasarkan tanggal jatuh tempo dinamis masing-masing penghuni
const isResidentPaid = (resident: any, residentBills: any[]) => {
  if (!resident) return false;

  const hasLunasBill = residentBills.some(b => b.status === 'lunas');
  const pendingBills = residentBills.filter(b => b.status === 'pending');
  const hasPendingBill = pendingBills.length > 0;

  const isEverPaid = Boolean(
    hasLunasBill || 
    resident.is_fingerprint_active || 
    (resident.active_until && new Date(resident.active_until).getTime() > 0)
  );

  if (!isEverPaid) {
    return false;
  }

  if (!hasPendingBill) {
    return true;
  }

  const now = new Date();
  const todayOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const isOverdue = pendingBills.some(b => {
    if (!b.due_date) return false;
    const d = new Date(b.due_date);
    if (isNaN(d.getTime())) return false;

    const dueDateOnly = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return todayOnly.getTime() > dueDateOnly.getTime();
  });

  return !isOverdue;
};

function AppContent() {
  const [currentUser, setCurrentUser] = useState<any>(() => {
    try {
      const saved = localStorage.getItem('smartkos_user');
      return saved ? JSON.parse(saved) : null;
    } catch(e) { return null; }
  });
  
  const [view, setView] = useState(() => {
    const saved = localStorage.getItem('smartkos_view');
    if (saved === 'admin_bills' || saved === 'admin_history') return 'admin_payments';
    return saved || 'login';
  }); 
  
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [lastRegUsername, setLastRegUsername] = useState('');
  
  const [users, setUsers] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [settings, setSettings] = useState({ tokopay_merchant_id: '', tokopay_secret_key: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [isScanningFP, setIsScanningFP] = useState(false);
  const [enrollCountdown, setEnrollCountdown] = useState(60);
  
  const [toast, setToast] = useState<{msg: string, type: string} | null>(null);
  const [paymentModal, setPaymentModal] = useState<any>(null);
  const [qrisData, setQrisData] = useState<string | null>(null);
  const [qrisPayUrl, setQrisPayUrl] = useState<string | null>(null);
  const [roomModal, setRoomModal] = useState<any>(null);
  const [billModal, setBillModal] = useState<any>(null);
  const [expenseModal, setExpenseModal] = useState(false);
  const [enrollSuccessModal, setEnrollSuccessModal] = useState<any>(null);
  const [changeMethodModal, setChangeMethodModal] = useState<any>(null);
  const [floorFilter, setFloorFilter] = useState<'all' | 'lt2' | 'lt3'>('all');
  const [settingsTab, setSettingsTab] = useState<'tokopay' | 'devices' | 'fonnte'>('tokopay');
  const [paymentTab, setPaymentTab] = useState<'pending' | 'history'>('pending');
  const [residentFloorFilter, setResidentFloorFilter] = useState<'all' | 'lt2' | 'lt3'>('all');
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [isChoosingRoom, setIsChoosingRoom] = useState(false);

  const [testWaPhone, setTestWaPhone] = useState('');

  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userFilterTab, setUserFilterTab] = useState<'all' | 'no_room' | 'has_room' | 'active'>('all');
  const [adminUserModal, setAdminUserModal] = useState<{ type: 'add' | 'edit', data?: any } | null>(null);
  const [deleteUserModal, setDeleteUserModal] = useState<any | null>(null);

  // State Peraturan & Undang-Undang Kos
  const [kosRulesText, setKosRulesText] = useState<string>(DEFAULT_KOS_RULES);
  const [isEditingRules, setIsEditingRules] = useState(false);
  const [isAgreeingRules, setIsAgreeingRules] = useState(false);

  // State Hitungan Mundur 10 Menit (600 detik) Pembayaran QRIS
  const [qrisSecondsLeft, setQrisSecondsLeft] = useState<number>(600);
  const [qrisExpired, setQrisExpired] = useState<boolean>(false);

  // State Upload & Pratinjau Dokumen Penghuni (Foto Wajah, Foto KTP, Foto KK)
  const [residentDocs, setResidentDocs] = useState<{ photo_face: string, photo_ktp: string, photo_kk: string }>({
    photo_face: '',
    photo_ktp: '',
    photo_kk: ''
  });
  const [docViewModal, setDocViewModal] = useState<any | null>(null);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [savingDocField, setSavingDocField] = useState<string | null>(null);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<number, boolean>>({});
  const [zoomedDoc, setZoomedDoc] = useState<{ src: string, label: string } | null>(null);

  const togglePasswordVisibility = (userId: number) => {
    setVisiblePasswords(prev => ({ ...prev, [userId]: !prev[userId] }));
  };
  const [reportStartDate, setReportStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [reportEndDate, setReportEndDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [appliedStartDate, setAppliedStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [appliedEndDate, setAppliedEndDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });

  const showToast = (msg: string, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('smartkos_user', JSON.stringify(currentUser));
      localStorage.setItem('smartkos_view', view);
    } else {
      localStorage.removeItem('smartkos_user');
      localStorage.removeItem('smartkos_view');
    }
  }, [currentUser, view]);

  const fetchDashboardData = async (isManual = false, isBackground = false) => {
    if (!currentUser) return;
    if (!isBackground) setIsLoading(true);
    try {
      if (currentUser.role === 'admin') {
        const [resUsers, resRooms, resBills, resLogs, resSettings, resExpenses] = await Promise.all([
          axios.get('/api/users').catch(() => ({ data: [] })), 
          axios.get('/api/rooms').catch(() => ({ data: [] })), 
          axios.get('/api/bills').catch(() => ({ data: [] })), 
          axios.get('/api/logs').catch(() => ({ data: [] })), 
          axios.get('/api/settings').catch(() => ({ data: {} })),
          axios.get('/api/expenses').catch(() => ({ data: [] }))
        ]);
        setUsers(Array.isArray(resUsers.data) ? resUsers.data : []); 
        setRooms(Array.isArray(resRooms.data) ? resRooms.data : []); 
        setBills(Array.isArray(resBills.data) ? resBills.data : []); 
        setLogs(Array.isArray(resLogs.data) ? resLogs.data : []); 
        setSettings(resSettings.data || {});
        if (resSettings.data?.kos_rules) {
          setKosRulesText(resSettings.data.kos_rules);
        }
        setExpenses(Array.isArray(resExpenses.data) ? resExpenses.data : []);
        if (isManual) showToast('Data dashboard berhasil diperbarui', 'success');
      } else {
        const [resRooms, resBills, resSettings, resMe] = await Promise.all([
          axios.get('/api/rooms').catch(() => ({ data: [] })), 
          axios.get('/api/bills').catch(() => ({ data: [] })),
          axios.get('/api/settings').catch(() => ({ data: {} })),
          axios.get('/api/users').catch(() => ({ data: [] }))
        ]);
        const rList = Array.isArray(resRooms.data) ? resRooms.data : [];
        const bList = Array.isArray(resBills.data) ? resBills.data : [];
        const uList = Array.isArray(resMe.data) ? resMe.data : [];
        setRooms(rList); 
        setBills(bList); 
        if (resSettings.data?.kos_rules) {
          setKosRulesText(resSettings.data.kos_rules);
        }

        const freshMe = uList.find((u: any) => u.id === currentUser.id);
        if (freshMe) {
          setCurrentUser((prev: any) => ({
            ...prev,
            agreed_rules: freshMe.agreed_rules,
            agreed_rules_at: freshMe.agreed_rules_at,
            has_face: freshMe.has_face,
            has_ktp: freshMe.has_ktp,
            has_kk: freshMe.has_kk,
            is_fingerprint_active: freshMe.is_fingerprint_active,
            fingerprint_id: freshMe.fingerprint_id,
            active_until: freshMe.active_until
          }));
        }
         
        const myBill = bList.find((b: any) => b.user_id === currentUser.id);
        if (!myBill && currentUser.active_until === null && currentUser.room_id) {
          const updatedUser = {...currentUser, room_id: null};
          setCurrentUser(updatedUser);
          showToast('Waktu pembayaran habis. Kamar dibatalkan otomatis.', 'error');
        } else if (isManual) {
          showToast('Data berhasil diperbarui', 'success');
        }
      }
    } catch (error) {
      if (!isBackground) showToast('Gagal memuat data dari server.', 'error');
    } finally {
      if (!isBackground) setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser || view === 'login' || view === 'register') return;

    fetchDashboardData(false, false);

    const realTimeInterval = setInterval(() => {
      fetchDashboardData(false, true);
    }, 4000);

    return () => clearInterval(realTimeInterval);
  }, [currentUser?.id, currentUser?.room_id, view]);

  useEffect(() => {
    let intervalId: any;

    if (paymentModal && !qrisExpired) {
      intervalId = setInterval(async () => {
        try {
          const response = await axios.get('/api/bills');
          const bList = Array.isArray(response.data) ? response.data : [];
          const updatedBill = bList.find((b: any) => b.id === paymentModal.id);
          
          if (updatedBill && updatedBill.status === 'lunas') {
            setPaymentModal(null);
            const nextMonthDate = new Date();
            nextMonthDate.setMonth(nextMonthDate.getMonth() + 1);
            const updatedUser = {
              ...currentUser, 
              is_fingerprint_active: true, 
              active_until: nextMonthDate.toISOString()
            };
            setCurrentUser(updatedUser);
            const methodUsed = updatedBill.payment_method || 'QRIS';
            showToast(`🎉 Pembayaran via ${methodUsed} Berhasil! Struk lunas dikirim ke WA & tagihan bulan depan dijadwalkan.`, 'success');
            fetchDashboardData();
            clearInterval(intervalId); 
          }
        } catch (error) {}
      }, 3000);
    }

    return () => { if (intervalId) clearInterval(intervalId); };
  }, [paymentModal, qrisExpired]);

  // Hitungan mundur waktu pembayaran QRIS 10 menit (600 detik)
  useEffect(() => {
    if (!paymentModal || qrisExpired) return;

    const timerId = setInterval(() => {
      setQrisSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerId);
          setQrisExpired(true);
          showToast('Waktu pembayaran QRIS 10 menit telah habis. Pembayaran gagal.', 'error');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerId);
  }, [paymentModal, qrisExpired]);

  const formatCountdownMMSS = (totalSec: number) => {
    const safeSec = Math.max(0, totalSec);
    const mins = Math.floor(safeSec / 60);
    const secs = safeSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleLogin = async (e: any) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await axios.post('/api/auth/login', { 
        username: e.target.username.value, password: e.target.password.value 
      });
      if (response.data.success) {
        setCurrentUser(response.data.user);
        setView(response.data.user.role === 'admin' ? 'admin_dashboard' : 'resident_dashboard');
        showToast(`Selamat datang, ${response.data.user.name}`, 'success');
      } else {
        showToast(response.data.message, 'error');
      }
    } catch (error) { showToast('Koneksi server gagal.', 'error'); } 
    finally { setIsLoading(false); }
  };

  const handleRegister = async (e: any) => {
    e.preventDefault();
    setIsLoading(true);
    const fd = new FormData(e.target);
    const newUsername = fd.get('username') as string;
    try {
      const response = await axios.post('/api/auth/register', { 
        name: fd.get('name'),
        address: fd.get('address'),
        username: newUsername,
        email: fd.get('email'),
        phone: fd.get('phone'),
        password: fd.get('password')
      });
      if (response.data.success) {
        setLastRegUsername(newUsername);
        showToast('Pendaftaran berhasil! Silakan login.', 'success');
        setView('login');
      } else { showToast(response.data.message, 'error'); }
    } catch (error) { showToast('Gagal mendaftar akun.', 'error'); } 
    finally { setIsLoading(false); }
  };

  const handleUpdateProfile = async (e: any) => {
    e.preventDefault();
    setIsLoading(true);
    const fd = new FormData(e.target);
    try {
      const response = await axios.post('/api/auth/update-profile', {
        userId: currentUser?.id,
        name: fd.get('name'),
        address: fd.get('address'),
        email: fd.get('email'),
        phone: fd.get('phone'),
        password: fd.get('password')
      });
      if (response.data.success) {
        setCurrentUser(response.data.user);
        showToast('Profil Anda berhasil diperbarui!', 'success');
      } else {
        showToast(response.data.message || 'Gagal update profil', 'error');
      }
    } catch (error) {
      showToast('Koneksi server gagal.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => { 
    setCurrentUser(null); 
    setView('login'); 
    setIsMobileMenuOpen(false);
    localStorage.removeItem('smartkos_user');
    localStorage.removeItem('smartkos_view');
  };

  const handleSaveRoom = async (e: any) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = { number: fd.get('number'), name: fd.get('name'), price: parseInt(fd.get('price') as string, 10) };
    setIsLoading(true);
    try {
      if (roomModal.type === 'add') await axios.post('/api/rooms', payload);
      else await axios.put(`/api/rooms?id=${roomModal.data.id}`, payload);
      showToast('Data kamar disimpan', 'success'); setRoomModal(null); fetchDashboardData();
    } catch (error) { showToast('Gagal menyimpan kamar', 'error'); } 
    finally { setIsLoading(false); }
  };

  const handleDeleteRoom = async (id: number) => {
    try {
      await axios.delete(`/api/rooms?id=${id}`);
      showToast('Kamar berhasil dihapus', 'success'); 
      fetchDashboardData();
    } catch (error: any) { 
      showToast(error.response?.data?.message || 'Gagal menghapus kamar. Pastikan tidak ada penghuni aktif.', 'error'); 
    }
  };

  const handleToggleRoomFingerprint = async (id: number, currentStatus: boolean) => {
    try {
      await axios.put(`/api/rooms?id=${id}`, { fingerprint_status: !currentStatus });
      fetchDashboardData();
      showToast(`Hardware Fingerprint ${!currentStatus ? 'Diaktifkan' : 'Dinonaktifkan'}`, 'success');
    } catch (error) { showToast('Gagal update hardware', 'error'); }
  };

  const handleDeleteHistory = async (id: number) => {
    try {
      await axios.delete(`/api/bills?id=${id}`);
      showToast('Riwayat transaksi berhasil dihapus', 'success'); 
      fetchDashboardData();
    } catch (error) { showToast('Gagal menghapus riwayat', 'error'); }
  };

  const handleClearLogs = async () => {
    setIsLoading(true);
    try {
      await axios.delete('/api/logs');
      showToast('Semua catatan log pintu berhasil dibersihkan', 'success');
      fetchDashboardData();
    } catch (error) { showToast('Gagal membersihkan log', 'error'); }
    finally { setIsLoading(false); }
  };

  const handleSaveDevice = async (roomId: number, deviceId: string) => {
    setIsLoading(true);
    try {
      await axios.put(`/api/rooms?id=${roomId}`, { device_id: deviceId });
      showToast('Perangkat Fingerprint berhasil dihubungkan!', 'success');
      fetchDashboardData();
    } catch (error) { showToast('Gagal menghubungkan perangkat', 'error'); }
    finally { setIsLoading(false); }
  };

  const handleSaveExpense = async (e: any) => {
    e.preventDefault();
    setIsLoading(true);
    const fd = new FormData(e.target);
    try {
      await axios.post('/api/expenses', {
        title: fd.get('title'),
        nominal: fd.get('nominal'),
        category: fd.get('category'),
        expense_date: fd.get('expense_date')
      });
      showToast('Pengeluaran berhasil dicatat!', 'success');
      setExpenseModal(false);
      fetchDashboardData();
    } catch (err) {
      showToast('Gagal menyimpan pengeluaran', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteExpense = async (id: number) => {
    try {
      await axios.delete(`/api/expenses?id=${id}`);
      showToast('Data pengeluaran berhasil dihapus', 'success');
      fetchDashboardData();
    } catch (err) {
      showToast('Gagal menghapus data pengeluaran', 'error');
    }
  };

  const handleSaveSettings = async (e: any) => {
    e.preventDefault();
    setIsLoading(true);
    const fd = new FormData(e.target);
    try {
      await axios.post('/api/settings', {
        merchant_id: fd.get('merchant_id') !== null ? fd.get('merchant_id') : settings.tokopay_merchant_id,
        secret_key: fd.get('secret_key') !== null ? fd.get('secret_key') : settings.tokopay_secret_key,
        fonnte_token: fd.get('fonnte_token') !== null ? fd.get('fonnte_token') : ((settings as any).fonnte_token || '')
      });
      showToast('Konfigurasi pengaturan berhasil disimpan!', 'success');
      fetchDashboardData();
    } catch (error) {
      showToast('Gagal simpan setting', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestFonnte = async () => {
    if (!testWaPhone.trim()) {
      showToast('Masukkan nomor WhatsApp tujuan tes terlebih dahulu', 'error');
      return;
    }
    setIsLoading(true);
    showToast('Mengirim pesan tes via Fonnte...', 'info');
    try {
      const res = await axios.post('/api/whatsapp?action=test', { phone: testWaPhone });
      if (res.data.success) {
        showToast('Pesan WhatsApp uji coba berhasil terkirim!', 'success');
      } else {
        showToast(res.data.message || 'Gagal mengirim pesan', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gagal terhubung ke WhatsApp Fonnte', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendWaReminder = async (billId: number) => {
    setIsLoading(true);
    showToast('Mengirim pengingat WhatsApp...', 'info');
    try {
      const res = await axios.post('/api/whatsapp?action=send-reminder', { bill_id: billId });
      if (res.data.success) {
        showToast('Pesan pengingat jatuh tempo berhasil dikirim ke WhatsApp penghuni!', 'success');
        fetchDashboardData();
      } else {
        showToast(res.data.message || 'Gagal mengirim pengingat', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gagal mengirim WhatsApp', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestTokoPay = async () => {
    showToast('Menghubungi Server TokoPay...', 'info');
    try {
      const response = await axios.get('/api/payment/test');
      if (response.data.success) showToast(response.data.message, 'success');
      else showToast(response.data.message, 'error');
    } catch (error) { showToast('Error koneksi API TokoPay', 'error'); }
  };

  const handleChooseRoom = async (roomId: number) => {
    if (isChoosingRoom) return;
    setIsChoosingRoom(true);
    try {
      const response = await axios.post('/api/users?action=choose-room', { userId: currentUser?.id, roomId });
      if (response.data.success) {
        showToast('Kamar dipesan! Segera lunasi tagihan.', 'success');
        setCurrentUser((prev: any) => prev ? { ...prev, room_id: roomId } : prev);
        fetchDashboardData(false, true);
      } else { showToast(response.data.message, 'error'); }
    } catch (error) { showToast('Gagal memproses kamar. Coba lagi.', 'error'); }
    finally { setIsChoosingRoom(false); }
  };

  const handleSaveAdminUser = async (e: any) => {
    e.preventDefault();
    setIsLoading(true);
    const fd = new FormData(e.target);
    const payload: any = {
      name: fd.get('name'),
      username: fd.get('username'),
      phone: fd.get('phone'),
      email: fd.get('email'),
      address: fd.get('address'),
      room_id: fd.get('room_id') ? Number(fd.get('room_id')) : null,
    };
    const pwd = fd.get('password');
    if (pwd && String(pwd).trim() !== '') {
      payload.password = String(pwd).trim();
    }

    try {
      if (adminUserModal?.type === 'add') {
        const res = await axios.post('/api/users?action=admin-create', payload);
        if (res.data.success) {
          showToast('Akun penghuni baru berhasil dibuat!', 'success');
          setAdminUserModal(null);
          fetchDashboardData();
        } else {
          showToast(res.data.message || 'Gagal membuat akun', 'error');
        }
      } else {
        payload.userId = adminUserModal?.data?.id;
        const res = await axios.put('/api/users', payload);
        if (res.data.success) {
          showToast('Data akun berhasil diperbarui!', 'success');
          setAdminUserModal(null);
          fetchDashboardData();
        } else {
          showToast(res.data.message || 'Gagal update data', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gagal memproses ke server', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteUserModal) return;
    setIsLoading(true);
    try {
      await axios.delete(`/api/users?id=${deleteUserModal.id}`);
      showToast(`Akun ${deleteUserModal.name} berhasil dihapus permanen`, 'success');
      setDeleteUserModal(null);
      fetchDashboardData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gagal menghapus pengguna', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleUserAccess = async (u: any) => {
    setIsLoading(true);
    try {
      const nextActive = !u.is_fingerprint_active;
      await axios.put('/api/users', {
        userId: u.id,
        fingerprint_id: nextActive ? (u.fingerprint_id || u.id.toString()) : u.fingerprint_id,
        is_fingerprint_active: nextActive
      });
      showToast(`Akses pintu ${u.name} ${nextActive ? 'diaktifkan (Lunas)' : 'dikunci (Terkunci)'}!`, 'success');
      fetchDashboardData();
    } catch (e) {
      showToast('Gagal mengubah status akses', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateBills = async () => {
    setIsLoading(true);
    try {
      await axios.post('/api/bills'); showToast('Tagihan otomatis dibuat (ADIBKOS)', 'success'); fetchDashboardData();
    } catch (error) { showToast('Gagal membuat tagihan', 'error'); } 
    finally { setIsLoading(false); }
  };

  const handleEditBill = async (e: any) => {
    e.preventDefault();
    try {
      await axios.put(`/api/bills?id=${billModal.id}`, { nominal: e.target.nominal.value });
      showToast('Tagihan diperbarui', 'success'); setBillModal(null); fetchDashboardData();
    } catch (error) { showToast('Gagal update', 'error'); }
  };

  const handleSetLunasManual = async (billId: number, userId: number) => {
    setIsLoading(true);
    try {
      await axios.put(`/api/bills?id=${billId}`, { action: 'set_lunas', user_id: userId, payment_method: 'Tunai / Manual' });
      showToast('Tagihan dilunasi! Akses aktif & tagihan bulan depan dijadwalkan ke WA dalam 3 menit.', 'success');
      fetchDashboardData();
    } catch (error) { showToast('Gagal set lunas tagihan', 'error'); }
    finally { setIsLoading(false); }
  };

  const handleChangePaymentMethod = async (billId: number, newMethod: string) => {
    setIsLoading(true);
    try {
      await axios.put(`/api/bills?id=${billId}`, { payment_method: newMethod });
      showToast(`Metode pembayaran berhasil diubah ke ${newMethod}`, 'success');
      setChangeMethodModal(null);
      fetchDashboardData();
    } catch (error) {
      showToast('Gagal memperbarui metode pembayaran', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePayQRIS = async (bill: any) => {
    setPaymentModal(bill); 
    setQrisData(null);
    setQrisPayUrl(null);
    setQrisSecondsLeft(600);
    setQrisExpired(false);
    try {
      const response = await axios.post('/api/payment/qris', { refId: bill.ref_id, nominal: bill.nominal });
      if (response.data.success && response.data.qr_url) {
        setQrisData(response.data.qr_url);
        setQrisPayUrl(response.data.pay_url || null);
        const initSec = response.data.expires_in_seconds ? Number(response.data.expires_in_seconds) : 600;
        setQrisSecondsLeft(initSec > 0 ? initSec : 600);
        setQrisExpired(false);
        if (response.data.new_ref_id) {
           setPaymentModal({...bill, ref_id: response.data.new_ref_id});
           fetchDashboardData();
        }
      } else {
        showToast(response.data.message || 'Gagal koneksi TokoPay', 'error');
        setPaymentModal(null);
      }
    } catch (error: any) { 
      showToast(error.response?.data?.message || 'Error koneksi API TokoPay', 'error');
      setPaymentModal(null);
    }
  };

  // Fetch dokumen lengkap (Foto Wajah, KTP, KK) untuk user tertentu
  const fetchUserDocuments = async (targetUserId: number, openModalForUser: any = null) => {
    setIsLoadingDocs(true);
    try {
      const res = await axios.get(`/api/users?action=documents&userId=${targetUserId}`);
      if (res.data.success && res.data.documents) {
        const docs = res.data.documents;
        if (openModalForUser) {
          setDocViewModal({
            user: openModalForUser,
            photo_face: docs.photo_face || '',
            photo_ktp: docs.photo_ktp || '',
            photo_kk: docs.photo_kk || ''
          });
        } else {
          setResidentDocs({
            photo_face: docs.photo_face || '',
            photo_ktp: docs.photo_ktp || '',
            photo_kk: docs.photo_kk || ''
          });
        }
      }
    } catch (err) {
      showToast('Gagal memuat dokumen identitas', 'error');
    } finally {
      setIsLoadingDocs(false);
    }
  };

  useEffect(() => {
    if (currentUser && currentUser.role !== 'admin' && view === 'resident_profile') {
      fetchUserDocuments(currentUser.id);
    }
  }, [view, currentUser?.id]);

  const handleSelectDocumentFile = async (field: 'photo_face' | 'photo_ktp' | 'photo_kk', file?: File, isAdminModal = false) => {
    if (!file) return;
    const targetUid = isAdminModal && docViewModal ? docViewModal.user?.id : currentUser?.id;
    if (!targetUid) return;

    setSavingDocField(field);
    try {
      const compressed = await compressImageToBase64(file);
      if (isAdminModal && docViewModal) {
        setDocViewModal({ ...docViewModal, [field]: compressed });
      } else {
        setResidentDocs(prev => ({ ...prev, [field]: compressed }));
      }

      // Langsung simpan satuan ke server agar anti-gagal dan tidak perlu menunggu 3 foto penuh
      const res = await axios.post('/api/users?action=upload-documents', {
        userId: targetUid,
        field,
        imageData: compressed
      });

      if (res.data.success) {
        const labelMap: Record<string, string> = {
          photo_face: 'Foto Wajah',
          photo_ktp: 'Foto e-KTP',
          photo_kk: 'Foto Kartu Keluarga'
        };
        showToast(`${labelMap[field] || 'Dokumen'} berhasil tersimpan permanen!`, 'success');
        if (!isAdminModal) {
          const flagKey = field === 'photo_face' ? 'has_face' : field === 'photo_ktp' ? 'has_ktp' : 'has_kk';
          setCurrentUser((prev: any) => prev ? { ...prev, [flagKey]: true } : prev);
        }
        fetchDashboardData(false, true);
      } else {
        showToast(res.data.message || 'Gagal menyimpan foto ke server', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gagal memproses & menyimpan foto', 'error');
    } finally {
      setSavingDocField(null);
    }
  };

  const handleSaveResidentDocuments = async (targetUserId: number, docsPayload: any, closeModal = false) => {
    setIsLoading(true);
    try {
      const res = await axios.post('/api/users?action=upload-documents', {
        userId: targetUserId,
        photo_face: docsPayload.photo_face,
        photo_ktp: docsPayload.photo_ktp,
        photo_kk: docsPayload.photo_kk
      });
      if (res.data.success) {
        showToast('Seluruh dokumen identitas berhasil disimpan!', 'success');
        if (closeModal) setDocViewModal(null);
        fetchDashboardData();
      } else {
        showToast(res.data.message || 'Gagal menyimpan dokumen', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gagal mengunggah dokumen ke server', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveKosRules = async () => {
    setIsLoading(true);
    try {
      const res = await axios.post('/api/settings', { kos_rules: kosRulesText });
      if (res.data.success) {
        showToast('Peraturan & Undang-Undang Kos berhasil diperbarui!', 'success');
        setIsEditingRules(false);
        fetchDashboardData();
      }
    } catch (err) {
      showToast('Gagal menyimpan peraturan kos', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAgreeKosRules = async () => {
    if (!currentUser?.id) {
      showToast('Sesi pengguna tidak ditemukan, silakan login ulang.', 'error');
      return;
    }
    setIsAgreeingRules(true);
    try {
      const res = await axios.post('/api/users?action=agree-rules', { userId: currentUser.id });
      if (res.data?.success) {
        const agreedAt = res.data.agreed_rules_at || new Date().toISOString();
        const updated = { ...currentUser, agreed_rules: true, agreed_rules_at: agreedAt };
        setCurrentUser(updated);
        localStorage.setItem('smartkos_user', JSON.stringify(updated));
        showToast('Terima kasih! Persetujuan Peraturan Kos Anda telah tercatat.', 'success');
        fetchDashboardData(false, true);
      } else {
        showToast(res.data?.message || 'Gagal menyimpan persetujuan', 'error');
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gagal menyimpan persetujuan', 'error');
    } finally {
      setIsAgreeingRules(false);
    }
  };

  const handleStartEnrollment = async () => {
    setIsLoading(true);
    try {
      const response = await axios.post('/api/users?action=start-enroll', { userId: currentUser?.id });
      if (response.data.success) {
        setCurrentUser({ ...currentUser, fingerprint_id: null });
        setIsScanningFP(true);
        setEnrollCountdown(90);
        showToast('Mode rekam aktif! Tempelkan jari Anda ke sensor di pintu sekarang.', 'info');
      } else {
        showToast(response.data.message, 'error');
      }
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Gagal memulai pendaftaran', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelEnrollment = async () => {
    try {
      await axios.post('/api/users?action=cancel-enroll', { userId: currentUser?.id });
    } catch (e) {}
    setIsScanningFP(false);
    showToast('Perekaman sidik jari dibatalkan.', 'info');
  };

  useEffect(() => {
    let timer: any;
    let pollInterval: any;

    if (isScanningFP && currentUser) {
      timer = setInterval(() => {
        setEnrollCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            setIsScanningFP(false);
            showToast('Waktu pendaftaran habis. Silakan coba lagi.', 'error');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      pollInterval = setInterval(async () => {
        try {
          const res = await axios.get('/api/users');
          const uList = Array.isArray(res.data) ? res.data : [];
          const myData = uList.find((u: any) => u.id === currentUser?.id);
          
          if (myData && myData.fingerprint_id) {
            setCurrentUser({ 
              ...currentUser, 
              fingerprint_id: myData.fingerprint_id, 
              is_fingerprint_active: true 
            });
            setIsScanningFP(false);
            clearInterval(pollInterval);
            clearInterval(timer);
            setEnrollSuccessModal({ slot_id: myData.fingerprint_id });
            fetchDashboardData();
          }
        } catch (e) {}
      }, 2000);
    }

    return () => {
      if (timer) clearInterval(timer);
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [isScanningFP, currentUser]);

  const handleResetResidentFp = async () => {
    setIsLoading(true);
    try {
      await axios.put('/api/users', {
        userId: currentUser?.id,
        fingerprint_id: null
      });
      const updatedUser = { ...currentUser, fingerprint_id: null };
      setCurrentUser(updatedUser);
      showToast('Sidik jari berhasil direset. Silakan daftarkan jari baru.', 'success');
      fetchDashboardData();
    } catch (error) {
      showToast('Gagal menghapus sidik jari', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const safeBills = Array.isArray(bills) ? bills : [];
  const safeUsers = Array.isArray(users) ? users : [];
  const safeRooms = Array.isArray(rooms) ? rooms : [];
  const safeExpenses = Array.isArray(expenses) ? expenses : [];
  const safeLogs = Array.isArray(logs) ? logs : [];

  const totalPemasukan = safeBills
    .filter(b => b.status === 'lunas')
    .reduce((sum, b) => sum + (Number(b.nominal) || 0), 0);

  const totalPengeluaran = safeExpenses
    .reduce((sum, e) => sum + (Number(e.nominal) || 0), 0);

  const isRoomOccupied = (r: any) => {
    if (!r) return false;
    const hasResident = safeUsers.some(u => 
      (!u.role || u.role === 'resident' || u.role !== 'admin') && (
        (u.room_id && (String(u.room_id).trim() === String(r.id).trim() || String(u.room_id).trim() === String(r.number).trim())) ||
        (r.resident_id && String(r.resident_id).trim() === String(u.id).trim())
      )
    );
    return hasResident || r.status === 'occupied' || Boolean(r.resident_id);
  };

  const unpaidTenantsCount = safeRooms.filter(r => {
    if (!isRoomOccupied(r)) return false;
    const resident = safeUsers.find(u => 
      (r.resident_id && String(u.id).trim() === String(r.resident_id).trim()) ||
      (u.room_id && (String(u.room_id).trim() === String(r.id).trim() || String(u.room_id).trim() === String(r.number).trim()))
    );
    const targetUserId = resident?.id || r.resident_id;
    const residentBills = safeBills.filter(b => targetUserId && String(b.user_id).trim() === String(targetUserId).trim());
    return !isResidentPaid(resident, residentBills);
  }).length;

  const totalBelumLunas = unpaidTenantsCount;

  const totalKamarCount = safeRooms.length || 1;
  const kamarTerisiCount = safeRooms.filter(r => isRoomOccupied(r)).length;
  const kamarKosongCount = Math.max(0, safeRooms.length - kamarTerisiCount);
  const occupancyPercent = safeRooms.length > 0 ? Math.round((kamarTerisiCount / safeRooms.length) * 100) : 0;

  const handleApplyReportFilter = () => {
    setAppliedStartDate(reportStartDate);
    setAppliedEndDate(reportEndDate);
    showToast('Laporan berhasil disaring sesuai tanggal', 'info');
  };

  const handlePrintReport = () => {
    window.print();
  };

  const filteredReportBills = safeBills.filter(b => {
    if (b.status !== 'lunas') return false;
    const dateStr = (b.created_at || b.due_date || '').split('T')[0];
    if (!dateStr) return true;
    return dateStr >= appliedStartDate && dateStr <= appliedEndDate;
  });

  const filteredReportExpenses = safeExpenses.filter(e => {
    const dateStr = (e.expense_date || e.created_at || '').split('T')[0];
    if (!dateStr) return true;
    return dateStr >= appliedStartDate && dateStr <= appliedEndDate;
  });

  const reportPemasukan = filteredReportBills.reduce((sum, b) => sum + (Number(b.nominal) || 0), 0);
  const reportPengeluaran = filteredReportExpenses.reduce((sum, e) => sum + (Number(e.nominal) || 0), 0);
  const reportKeuntunganBersih = reportPemasukan - reportPengeluaran;

  const combinedReportTransactions = [
    ...filteredReportBills.map(b => {
      const user = safeUsers.find(u => u.id === b.user_id);
      const room = safeRooms.find(r => r.id === user?.room_id);
      const method = b.payment_method || 'QRIS';
      return {
        id: `bill-${b.id}`,
        date: (b.created_at || b.due_date || '').split('T')[0],
        type: 'Pemasukan',
        category: room ? `Kamar ${room.number}` : 'Sewa Kamar',
        description: `Pembayaran Sewa: ${user?.name || `User #${b.user_id}`} (${method})`,
        paymentMethod: method,
        income: Number(b.nominal) || 0,
        expense: 0
      };
    }),
    ...filteredReportExpenses.map(e => ({
      id: `exp-${e.id}`,
      date: (e.expense_date || e.created_at || '').split('T')[0],
      type: 'Pengeluaran',
      category: e.category || 'Operasional',
      description: e.title || '-',
      paymentMethod: 'Kas Kos',
      income: 0,
      expense: Number(e.nominal) || 0
    }))
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const handleExportExcel = () => {
    if (combinedReportTransactions.length === 0) {
      showToast('Tidak ada data transaksi pada rentang tanggal ini untuk diekspor', 'error');
      return;
    }

    let runningBalance = 0;
    const rowsHtml = combinedReportTransactions.map((t, idx) => {
      runningBalance += (t.income - t.expense);
      return `
        <tr>
          <td style="text-align:center;border:1px solid #94a3b8;">${idx + 1}</td>
          <td style="text-align:center;border:1px solid #94a3b8;">${t.date}</td>
          <td style="text-align:center;font-weight:bold;color:${t.type === 'Pemasukan' ? '#0284c7' : '#e11d48'};border:1px solid #94a3b8;">${t.type}</td>
          <td style="border:1px solid #94a3b8;">${t.category}</td>
          <td style="border:1px solid #94a3b8;">${t.description}</td>
          <td style="text-align:center;font-weight:bold;border:1px solid #94a3b8;">${t.paymentMethod}</td>
          <td style="text-align:right;border:1px solid #94a3b8;color:#0284c7;">${t.income > 0 ? t.income.toLocaleString('id-ID') : '-'}</td>
          <td style="text-align:right;border:1px solid #94a3b8;color:#e11d48;">${t.expense > 0 ? t.expense.toLocaleString('id-ID') : '-'}</td>
          <td style="text-align:right;font-weight:bold;border:1px solid #94a3b8;color:${runningBalance >= 0 ? '#16a34a' : '#e11d48'};">${runningBalance.toLocaleString('id-ID')}</td>
        </tr>
      `;
    }).join('');

    const excelTemplate = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <style>
          table { border-collapse: collapse; width: 100%; font-family: Calibri, Arial, sans-serif; font-size: 11pt; }
          th { background-color: #1e293b; color: #ffffff; border: 1px solid #0f172a; padding: 8px 12px; font-size: 11pt; text-align: center; }
          td { padding: 6px 10px; vertical-align: middle; }
          .header-box { background-color: #f1f5f9; font-weight: bold; border: 1px solid #cbd5e1; text-align: center; }
          .title { font-size: 16pt; font-weight: bold; text-align: center; }
          .subtitle { font-size: 11pt; text-align: center; color: #475569; }
        </style>
      </head>
      <body>
        <table>
          <tr><td colspan="9" class="title">LAPORAN ARUS KAS & KEUANGAN SMARTKOS</td></tr>
          <tr><td colspan="9" class="subtitle">Periode: ${appliedStartDate} s/d ${appliedEndDate} | Tanggal Ekspor: ${new Date().toLocaleDateString('id-ID')}</td></tr>
          <tr><td colspan="9"></td></tr>
          <tr>
            <td colspan="3" class="header-box">TOTAL PEMASUKAN</td>
            <td colspan="3" class="header-box">TOTAL PENGELUARAN</td>
            <td colspan="3" class="header-box">KEUNTUNGAN BERSIH (LABA)</td>
          </tr>
          <tr style="font-size: 13pt; font-weight: bold;">
            <td colspan="3" style="border:1px solid #cbd5e1; color:#0284c7; text-align:center;">Rp ${reportPemasukan.toLocaleString('id-ID')}</td>
            <td colspan="3" style="border:1px solid #cbd5e1; color:#e11d48; text-align:center;">Rp ${reportPengeluaran.toLocaleString('id-ID')}</td>
            <td colspan="3" style="border:1px solid #cbd5e1; color:${reportKeuntunganBersih >= 0 ? '#16a34a' : '#e11d48'}; text-align:center;">Rp ${reportKeuntunganBersih.toLocaleString('id-ID')}</td>
          </tr>
          <tr><td colspan="9"></td></tr>
          <thead>
            <tr>
              <th>No</th>
              <th>Tanggal</th>
              <th>Tipe</th>
              <th>Kamar / Kategori</th>
              <th>Keterangan / Penghuni</th>
              <th>Metode Bayar</th>
              <th>Pemasukan (Rp)</th>
              <th>Pengeluaran (Rp)</th>
              <th>Saldo Kumulatif (Rp)</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr style="background-color: #f8fafc; font-weight: bold;">
              <td colspan="6" style="text-align: right; border: 1px solid #94a3b8;">TOTAL:</td>
              <td style="text-align: right; border: 1px solid #94a3b8; color: #0284c7;">Rp ${reportPemasukan.toLocaleString('id-ID')}</td>
              <td style="text-align: right; border: 1px solid #94a3b8; color: #e11d48;">Rp ${reportPengeluaran.toLocaleString('id-ID')}</td>
              <td style="text-align: right; border: 1px solid #94a3b8; color: ${reportKeuntunganBersih >= 0 ? '#16a34a' : '#e11d48'};">Rp ${reportKeuntunganBersih.toLocaleString('id-ID')}</td>
            </tr>
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([excelTemplate], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Laporan_Keuangan_SmartKos_${appliedStartDate}_sd_${appliedEndDate}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('File Excel (.xls) berhasil diunduh!', 'success');
  };

  const getTrend6Months = () => {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const monthLabel = d.toLocaleDateString('id-ID', { month: 'short' });
      const fullLabel = `${monthLabel} ${year}`;

      const mBills = safeBills.filter(b => {
        if (b.status !== 'lunas') return false;
        const bDate = new Date(b.created_at || b.due_date);
        return bDate.getFullYear() === year && bDate.getMonth() === month;
      });
      const income = mBills.reduce((s, b) => s + (Number(b.nominal) || 0), 0);

      const mExpenses = safeExpenses.filter(e => {
        const eDate = new Date(e.expense_date || e.created_at);
        return eDate.getFullYear() === year && eDate.getMonth() === month;
      });
      const expense = mExpenses.reduce((s, e) => s + (Number(e.nominal) || 0), 0);
      const profit = income - expense;

      months.push({ label: fullLabel, income, expense, profit });
    }
    return months;
  };

  const trendData = getTrend6Months();
  const maxTrendVal = Math.max(
    1000000,
    ...trendData.flatMap(d => [d.income, d.expense, Math.abs(d.profit)])
  );

  const sortedRooms = [...safeRooms].sort((a, b) => {
    const numA = parseInt((a.number || '').toString().replace(/\D/g, ''), 10);
    const numB = parseInt((b.number || '').toString().replace(/\D/g, ''), 10);
    if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {
      return numA - numB;
    }
    return (a.number || '').toString().localeCompare((b.number || '').toString(), undefined, { numeric: true });
  });

  const getRoomFloor = (r: any): number => {
    const nameLower = (r.name || '').toLowerCase();
    if (nameLower.includes('lt 3') || nameLower.includes('lantai 3')) return 3;
    if (nameLower.includes('lt 2') || nameLower.includes('lantai 2')) return 2;
    const num = parseInt((r.number || '').toString().replace(/\D/g, ''), 10);
    if (!isNaN(num)) {
      if ((num >= 17 && num <= 19) || (num >= 301 && num <= 399)) return 3;
      if ((num >= 1 && num <= 16) || (num >= 201 && num <= 299)) return 2;
      if (num >= 17) return 3;
      if (num <= 16) return 2;
    }
    return 2;
  };

  const roomsLantai2 = sortedRooms.filter(r => getRoomFloor(r) === 2);
  const roomsLantai3 = sortedRooms.filter(r => getRoomFloor(r) === 3);

  const displayedRooms = floorFilter === 'lt2' 
    ? roomsLantai2 
    : floorFilter === 'lt3' 
      ? roomsLantai3 
      : sortedRooms;

  const totalTenantsWithRooms = safeUsers.filter(u => u.role === 'resident' && u.room_id).length;
  const totalLunasCount = Math.max(0, totalTenantsWithRooms - totalBelumLunas);

  const pendingBillsList = safeBills.filter(b => b.status === 'pending');
  const historyBillsList = safeBills.filter(b => b.status === 'lunas');

  const adminNavItems = [
    { id: 'admin_dashboard', icon: Activity, label: 'Dashboard Utama' },
    { id: 'admin_payments', icon: CreditCard, label: 'Pembayaran' },
    { id: 'admin_expenses', icon: Receipt, label: 'Buku Pengeluaran' },
    { id: 'admin_reports', icon: BarChart3, label: 'Laporan Keuangan' },
    { id: 'admin_logs', icon: FileText, label: 'Log Pintu' },
    { id: 'admin_users', icon: Users, label: 'Kelola User' },
    { id: 'admin_rules', icon: Scale, label: 'Peraturan Kos' },
    { id: 'admin_settings', icon: Settings, label: 'Pengaturan' }
  ];

  const renderAuth = () => (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-xl w-full max-w-md border border-slate-200">
        <div className="text-center mb-6">
          <div className="bg-blue-600 p-3 rounded-2xl text-white inline-block mb-3 shadow-md shadow-blue-600/30">
            <Fingerprint size={32} />
          </div>
          <h1 className="text-2xl font-black text-slate-800">SmartKos System</h1>
          <p className="text-slate-500 text-xs sm:text-sm">Masuk / Daftar Area Penghuni</p>
        </div>

        {view === 'login' || (!currentUser && view !== 'register') ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <input type="text" name="username" defaultValue={lastRegUsername} placeholder="Username" autoComplete="username" className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-slate-50 font-medium" required />
            <input type="password" name="password" placeholder="Password" autoComplete="current-password" className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-slate-50 font-medium" required />
            <button type="submit" disabled={isLoading} className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-bold shadow-md hover:bg-blue-700 cursor-pointer text-sm transition">
              {isLoading ? 'Memproses...' : 'Login ke Akun'}
            </button>
            <p className="text-center text-xs sm:text-sm text-slate-600 mt-4">Belum punya kamar? <button type="button" onClick={() => setView('register')} className="text-blue-600 font-bold hover:underline cursor-pointer">Daftar Baru</button></p>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Nama Lengkap</label>
              <input type="text" name="name" placeholder="Contoh: Rian Pratama" autoComplete="name" className="w-full p-2.5 text-sm border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50" required />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Alamat Lengkap (KTP)</label>
              <textarea name="address" rows={2} placeholder="Alamat asal / domisili KTP lengkap" className="w-full p-2.5 text-sm border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50 resize-none" required></textarea>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Username</label>
                <input type="text" name="username" placeholder="Username baru" autoComplete="username" className="w-full p-2.5 text-sm border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50 font-mono" required />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nomor WhatsApp</label>
                <input type="tel" name="phone" placeholder="Contoh: 08123456789" className="w-full p-2.5 text-sm border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50" required />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Email Aktif</label>
              <input type="email" name="email" placeholder="nama@email.com" autoComplete="email" className="w-full p-2.5 text-sm border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50" required />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Password</label>
              <input type="password" name="password" placeholder="Password akun" autoComplete="new-password" className="w-full p-2.5 text-sm border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50" required />
            </div>
            <button type="submit" disabled={isLoading} className="w-full bg-green-600 text-white py-3.5 rounded-xl font-bold shadow-md hover:bg-green-700 transition mt-2 cursor-pointer text-sm">
              {isLoading ? 'Mendaftarkan...' : 'Daftar Akun'}
            </button>
            <p className="text-center text-xs sm:text-sm text-slate-600 mt-3">Sudah punya akun? <button type="button" onClick={() => { setView('login'); setLastRegUsername(''); }} className="text-blue-600 font-bold hover:underline cursor-pointer">Login</button></p>
          </form>
        )}
      </div>
    </div>
  );

  const renderAdmin = () => (
    <div className="flex flex-col md:flex-row min-h-screen bg-slate-50">
      {/* 1. TOPBAR KHUSUS MOBILE ADMIN */}
      <div className="md:hidden bg-slate-900 text-white px-4 py-3 flex justify-between items-center sticky top-0 z-30 shadow-md print:hidden">
        <div className="flex items-center space-x-2.5">
          <div className="p-1.5 bg-blue-600 rounded-lg text-white">
            <Fingerprint size={20} />
          </div>
          <span className="font-black text-lg tracking-tight">SmartKos</span>
        </div>
        
        <div className="flex items-center space-x-2">
          <button 
            onClick={() => fetchDashboardData(true)} 
            className="p-2 text-slate-300 hover:text-white rounded-lg active:scale-95 transition cursor-pointer"
            title="Segarkan Data"
          >
            <RefreshCcw size={18} className={isLoading ? 'animate-spin text-blue-400' : ''} />
          </button>
          <button 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} 
            className="p-2 bg-slate-800 text-white rounded-lg active:scale-95 transition focus:outline-none cursor-pointer"
            aria-label="Toggle Navigation Menu"
          >
            {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* 2. DRAWER MENU SAMPING PADA MOBILE */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex print:hidden">
          <div 
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="relative flex-1 flex flex-col max-w-[280px] w-full bg-slate-900 text-white z-50 p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <Fingerprint className="text-blue-400" size={24} />
                <span className="font-black text-lg">Menu Admin</span>
              </div>
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            
            <nav className="flex-1 py-4 space-y-1.5 overflow-y-auto text-sm">
              {adminNavItems.map(item => {
                const isActive = (view === item.id || (item.id === 'admin_payments' && (view === 'admin_bills' || view === 'admin_history')));
                return (
                  <button 
                    key={item.id} 
                    onClick={() => {
                      setView(item.id);
                      setIsMobileMenuOpen(false);
                    }} 
                    className={`w-full flex items-center space-x-3 p-3 rounded-xl transition cursor-pointer text-left ${isActive ? 'bg-blue-600 font-bold text-white shadow-md' : 'hover:bg-slate-800 text-slate-300'}`}
                  >
                    <item.icon size={18} /> <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-slate-800">
              <button 
                onClick={logout} 
                className="w-full flex items-center p-3 text-rose-400 hover:bg-rose-600 hover:text-white rounded-xl transition cursor-pointer font-bold text-sm"
              >
                <LogOut size={18} className="mr-3" /> Keluar Sistem
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. SIDEBAR DESKTOP (STICKY DENGAN TOMBOL KELUAR PERMANEN DI BAWAH) */}
      <div className="w-64 bg-slate-900 text-white flex-col hidden md:flex md:sticky md:top-0 md:h-screen print:hidden flex-shrink-0">
        <div className="p-6 flex items-center space-x-3 border-b border-slate-800">
          <Fingerprint className="text-blue-400" size={28} />
          <span className="font-bold text-xl">AdminKos</span>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto text-sm">
          {adminNavItems.map(item => {
            const isActive = (view === item.id || (item.id === 'admin_payments' && (view === 'admin_bills' || view === 'admin_history')));
            return (
              <button 
                key={item.id} 
                onClick={() => setView(item.id)} 
                className={`w-full flex items-center space-x-3 p-3 rounded-lg transition cursor-pointer ${isActive ? 'bg-blue-600 font-bold' : 'hover:bg-slate-800 text-slate-300'}`}
              >
                <item.icon size={18} /> <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-800 mt-auto bg-slate-900">
          <button onClick={logout} className="w-full flex items-center p-3 text-red-400 hover:bg-red-600 hover:text-white rounded-lg transition cursor-pointer font-bold">
            <LogOut size={18} className="mr-3" /> Keluar
          </button>
        </div>
      </div>

      {/* 4. KONTEN UTAMA */}
      <div className="flex-1 p-3.5 sm:p-5 md:p-8 overflow-y-auto print:p-0 print:bg-white print:overflow-visible pb-16 md:pb-8">
        {/* Topbar Desktop */}
        <div className="hidden md:flex justify-between items-center mb-6 bg-white p-4 rounded-xl shadow-sm border border-slate-200 print:hidden">
          <div>
            <h2 className="text-xl font-black text-slate-800">Dashboard Manajemen SmartKos</h2>
            <p className="text-xs text-slate-500">Monitoring Hunian, Akses Pintu Biometrik & Arus Kas</p>
          </div>
          <button onClick={() => fetchDashboardData(true)} className="flex items-center text-blue-600 bg-blue-50 px-4 py-2 rounded-lg hover:bg-blue-100 transition font-bold text-sm cursor-pointer">
            <RefreshCcw size={16} className={`mr-2 ${isLoading && 'animate-spin'}`}/> Segarkan
          </button>
        </div>

        {/* VIEW 1: DASHBOARD UTAMA */}
        {view === 'admin_dashboard' && (
          <div className="space-y-4 md:space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
              <div className="bg-[#1e293b] text-white p-3.5 sm:p-5 rounded-2xl shadow-sm border border-slate-700 flex flex-col justify-between relative overflow-hidden">
                <div className="flex justify-between items-start mb-2 sm:mb-3">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-300 tracking-wider uppercase">
                    PEMASUKAN
                  </span>
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/10 flex items-center justify-center text-blue-300">
                    <TrendingUp size={15} />
                  </div>
                </div>
                <div>
                  <div className="text-lg sm:text-2xl font-black tracking-tight mb-0.5 sm:mb-1">
                    Rp {totalPemasukan.toLocaleString('id-ID')}
                  </div>
                  <span className="text-[10px] sm:text-xs text-slate-400 font-medium">
                    {totalLunasCount} dari {totalTenantsWithRooms} lunas
                  </span>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex justify-between items-start mb-2 sm:mb-3">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                    PENGELUARAN
                  </span>
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={() => setExpenseModal(true)} 
                      className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition cursor-pointer" 
                      title="Catat Pengeluaran"
                    >
                      <Plus size={13} />
                    </button>
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-500">
                      <TrendingDown size={15} />
                    </div>
                  </div>
                </div>
                <div>
                  <div className="text-lg sm:text-2xl font-black text-slate-800 tracking-tight mb-0.5 sm:mb-1">
                    Rp {totalPengeluaran.toLocaleString('id-ID')}
                  </div>
                  <span className="text-[10px] sm:text-xs text-slate-400 font-medium">Bulan ini</span>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex justify-between items-start mb-2 sm:mb-3">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                    BELUM LUNAS
                  </span>
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-500">
                    <Clock size={15} />
                  </div>
                </div>
                <div>
                  <div className="text-lg sm:text-2xl font-black text-slate-800 tracking-tight mb-0.5 sm:mb-1 flex items-baseline gap-1">
                    <span>{totalBelumLunas}</span>
                    <span className="text-xs sm:text-sm font-semibold text-slate-500">penyewa</span>
                  </div>
                  <span className="text-[10px] sm:text-xs text-slate-400 font-medium">Butuh ditagih</span>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                    HUNIAN
                  </span>
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-500">
                    <Home size={15} />
                  </div>
                </div>
                <div>
                  <div className="text-sm sm:text-base font-black text-slate-800 tracking-tight mb-1.5 sm:mb-2">
                    {kamarTerisiCount}/{totalKamarCount} <span className="text-[11px] sm:text-xs font-semibold text-slate-400">terisi</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden mb-1">
                    <div 
                      className="bg-blue-600 h-1.5 rounded-full transition-all duration-500" 
                      style={{ width: `${Math.min(occupancyPercent, 100)}%` }}
                    ></div>
                  </div>
                  <span className="text-[10px] sm:text-xs text-slate-400 font-medium">{occupancyPercent}% hunian</span>
                </div>
              </div>
            </div>

            {/* STATUS KAMAR */}
            <div className="space-y-3 sm:space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-800">Status Kamar</h3>
                  <p className="text-[11px] sm:text-xs text-slate-400 font-medium mt-0.5">
                    {sortedRooms.length} kamar · {kamarKosongCount} kosong · {totalBelumLunas} belum lunas
                  </p>
                </div>
                
                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end overflow-x-auto pb-1 sm:pb-0">
                  <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-bold whitespace-nowrap">
                    <button 
                      onClick={() => setFloorFilter('all')} 
                      className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition cursor-pointer text-xs ${floorFilter === 'all' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                    >
                      Semua ({sortedRooms.length})
                    </button>
                    <button 
                      onClick={() => setFloorFilter('lt2')} 
                      className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition cursor-pointer text-xs ${floorFilter === 'lt2' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                    >
                      Lt 2 ({roomsLantai2.length})
                    </button>
                    <button 
                      onClick={() => setFloorFilter('lt3')} 
                      className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition cursor-pointer text-xs ${floorFilter === 'lt3' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                    >
                      Lt 3 ({roomsLantai3.length})
                    </button>
                  </div>

                  <button 
                    onClick={() => setRoomModal({ type: 'add', data: {} })} 
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold flex items-center shadow-md shadow-blue-600/20 transition cursor-pointer whitespace-nowrap"
                  >
                    <Plus size={14} className="mr-1" /> Tambah Kamar
                  </button>
                </div>
              </div>

              {/* GRID DENAH STATUS KAMAR */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {displayedRooms.map(room => {
                  const resident = safeUsers.find(u => 
                    (room.resident_id && String(u.id).trim() === String(room.resident_id).trim()) ||
                    (u.room_id && (String(u.room_id).trim() === String(room.id).trim() || String(u.room_id).trim() === String(room.number).trim()))
                  );

                  const targetUserId = resident?.id || room.resident_id;
                  const residentBills = safeBills.filter(b => targetUserId && String(b.user_id).trim() === String(targetUserId).trim());
                  const isOccupied = Boolean(resident || room.status === 'occupied' || room.resident_id);
                  const isPaid = isResidentPaid(resident, residentBills);
                  const floorLabel = getRoomFloor(room) === 3 ? 'Lantai 3' : 'Lantai 2';

                  const masukDateStr = formatDateSafe(resident?.created_at);
                  const latestPendingBill = residentBills.find(b => b.status === 'pending') || residentBills[0];
                  const dueRaw = latestPendingBill?.due_date || resident?.active_until;
                  const dueDateStr = formatDueDate(dueRaw);

                  const residentPhone = resident?.phone || (resident?.username ? `@${resident.username}` : '-');
                  const residentName = resident?.name || (room.resident_id ? `Penghuni #${room.resident_id}` : 'Penghuni Aktif');

                  return (
                    <div 
                      key={room.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition p-3.5 sm:p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex justify-between items-start mb-2.5">
                          <div className="flex items-center space-x-2.5">
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-500">
                              <DoorOpen size={16} />
                            </div>
                            <div>
                              <h4 className="font-bold text-sm text-slate-800 leading-tight">
                                Kamar {room.number}
                              </h4>
                              <span className="text-[10px] sm:text-[11px] text-slate-400 font-medium">
                                {floorLabel}
                              </span>
                            </div>
                          </div>

                          {isOccupied ? (
                            isPaid ? (
                              <span className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-200/60 inline-flex items-center">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5"></span> Lunas
                              </span>
                            ) : (
                              <span className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-amber-50 text-amber-600 border border-amber-200/60 inline-flex items-center">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5"></span> Belum Lunas
                              </span>
                            )
                          ) : (
                            <span className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200 inline-flex items-center">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mr-1.5"></span> Kosong
                            </span>
                          )}
                        </div>

                        {isOccupied ? (
                          <div className="space-y-1.5 my-2.5 text-xs">
                            <div className="flex items-center text-slate-700 font-semibold truncate">
                              <UserCheck size={13} className="mr-2 text-slate-400 flex-shrink-0" />
                              <span className="truncate">{residentName}</span>
                            </div>
                            <div className="flex items-center text-slate-500 font-normal">
                              <Phone size={13} className="mr-2 text-slate-400 flex-shrink-0" />
                              <span>{residentPhone}</span>
                            </div>
                            <div className="flex items-center text-[10px] sm:text-[11px] text-slate-400 pt-0.5">
                              <Calendar size={13} className="mr-2 text-slate-400 flex-shrink-0" />
                              <span>Masuk: {masukDateStr}</span>
                              <span className="mx-1">·</span>
                              <span className={`font-semibold ${isPaid ? 'text-slate-600' : 'text-amber-600'}`}>
                                JT: {dueDateStr}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="my-2.5 py-4 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs font-semibold text-slate-400">
                            Kosong
                          </div>
                        )}
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex justify-between items-center text-xs">
                        <div>
                          <span className="text-slate-400 text-[10px] sm:text-xs font-medium block">Sewa / bulan</span>
                          <span className="font-black text-slate-800 text-xs sm:text-sm">
                            Rp {Number(room.price || 0).toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button 
                            onClick={() => setRoomModal({ type: 'edit', data: room })}
                            className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-bold transition flex items-center border border-blue-200 shadow-xs cursor-pointer"
                            title="Edit Data Kamar"
                          >
                            <Edit size={12} className="mr-1" /> Edit
                          </button>
                          <button 
                            onClick={() => handleDeleteRoom(room.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Hapus Kamar"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* VIEW: PEMBAYARAN */}
        {(view === 'admin_payments' || view === 'admin_bills' || view === 'admin_history') && (
          <div className="space-y-4 md:space-y-6">
            <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 sm:gap-4">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-slate-800 flex items-center">
                  <CreditCard className="mr-2 text-blue-600" size={22} /> Manajemen Pembayaran
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Format ADIBKOS, jatuh tempo dinamis, dan notifikasi WhatsApp Fonnte
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
                <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-bold w-full sm:w-auto justify-center">
                  <button 
                    onClick={() => setPaymentTab('pending')}
                    className={`flex-1 sm:flex-none px-3 py-2 rounded-lg flex items-center justify-center transition cursor-pointer ${paymentTab === 'pending' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    <Clock size={13} className="mr-1.5 text-amber-500" />
                    Pending ({pendingBillsList.length})
                  </button>
                  <button 
                    onClick={() => setPaymentTab('history')}
                    className={`flex-1 sm:flex-none px-3 py-2 rounded-lg flex items-center justify-center transition cursor-pointer ${paymentTab === 'history' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    <CheckCircle size={13} className="mr-1.5 text-emerald-500" />
                    Lunas ({historyBillsList.length})
                  </button>
                </div>

                <button 
                  onClick={handleGenerateBills} 
                  disabled={isLoading}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center shadow-md shadow-emerald-600/20 transition cursor-pointer whitespace-nowrap"
                >
                  <Plus size={14} className="mr-1.5" /> Buat Tagihan Baru
                </button>
              </div>
            </div>

            {/* TAB PENDING */}
            {paymentTab === 'pending' && (
              <div className="space-y-3">
                {/* Format Kartu Vertikal Khusus HP */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {pendingBillsList.map(b => {
                    const user = safeUsers.find(u => u.id === b.user_id);
                    const room = safeRooms.find(r => r.id === user?.room_id);
                    return (
                      <div key={b.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="font-bold text-slate-800 text-sm block">{user?.name || `User #${b.user_id}`}</span>
                            <span className="text-[11px] text-slate-400 font-medium">{room ? `Kamar ${room.number} (${room.name})` : 'Belum pilih kamar'}</span>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Belum Lunas
                          </span>
                        </div>

                        <div className="p-2.5 bg-slate-50 rounded-xl space-y-1 text-xs">
                          <div className="flex justify-between items-center font-mono">
                            <span className="text-[11px] text-slate-400">Invoice:</span>
                            <span className="font-bold text-blue-700">{b.ref_id}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-[11px] text-slate-400">Total Tagihan:</span>
                            <span className="font-black text-rose-600 text-sm">Rp {Number(b.nominal).toLocaleString('id-ID')}</span>
                          </div>
                          <div className="flex justify-between items-center text-slate-500 text-[11px]">
                            <span>Jatuh Tempo:</span>
                            <span className="font-semibold text-slate-700">{formatDueDate(b.due_date)}</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-1">
                          <button 
                            onClick={() => handleSetLunasManual(b.id, b.user_id)} 
                            className="py-2 px-1 bg-emerald-50 text-emerald-700 border border-emerald-300 rounded-xl text-[11px] font-bold text-center active:scale-95 transition cursor-pointer"
                          >
                            Set Lunas
                          </button>
                          <button 
                            onClick={() => handleSendWaReminder(b.id)}
                            disabled={isLoading}
                            className="py-2 px-1 bg-green-600 text-white rounded-xl text-[11px] font-bold text-center shadow-xs active:scale-95 transition flex items-center justify-center cursor-pointer"
                          >
                            <MessageSquare size={12} className="mr-1" /> Kirim WA
                          </button>
                          <button 
                            onClick={() => setBillModal(b)} 
                            className="py-2 px-1 bg-blue-50 text-blue-700 border border-blue-300 rounded-xl text-[11px] font-bold text-center active:scale-95 transition cursor-pointer"
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {pendingBillsList.length === 0 && (
                    <div className="bg-white p-8 rounded-2xl border text-center text-slate-400">
                      <CheckCircle size={36} className="mx-auto text-emerald-500 mb-2 opacity-80" />
                      <p className="font-bold text-slate-700 text-sm">Semua Tagihan Lunas!</p>
                      <p className="text-xs text-slate-400 mt-0.5">Tidak ada tagihan tertunda.</p>
                    </div>
                  )}
                </div>

                {/* Tabel Desktop Luas */}
                <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                        <tr>
                          <th className="p-4">Penghuni & Kamar</th>
                          <th className="p-4">Ref TokoPay (Invoice)</th>
                          <th className="p-4">Nominal</th>
                          <th className="p-4">Status</th>
                          <th className="p-4">Jatuh Tempo</th>
                          <th className="p-4 text-center">Aksi Pengelola</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pendingBillsList.map(b => {
                          const user = safeUsers.find(u => u.id === b.user_id);
                          const room = safeRooms.find(r => r.id === user?.room_id);
                          return (
                            <tr key={b.id} className="hover:bg-slate-50/80 transition">
                              <td className="p-4">
                                <span className="font-bold text-slate-800 text-sm block">{user?.name || `User #${b.user_id}`}</span>
                                <span className="text-[11px] text-slate-400 font-medium">{room ? `Kamar ${room.number} (${room.name})` : 'Belum pilih kamar'}</span>
                              </td>
                              <td className="p-4 font-mono font-bold text-slate-700 text-xs">
                                <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-md border border-blue-200">
                                  {b.ref_id}
                                </span>
                              </td>
                              <td className="p-4 font-black text-rose-600 font-mono text-sm">
                                Rp {Number(b.nominal).toLocaleString('id-ID')}
                              </td>
                              <td className="p-4">
                                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 inline-flex items-center">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5"></span> Belum Lunas
                                </span>
                              </td>
                              <td className="p-4 text-slate-600 font-semibold">
                                {formatDueDate(b.due_date)}
                              </td>
                              <td className="p-4 text-center">
                                <div className="inline-flex items-center gap-2">
                                  <button 
                                    onClick={() => handleSetLunasManual(b.id, b.user_id)} 
                                    className="text-emerald-700 hover:bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-300 text-xs font-bold transition shadow-xs flex items-center cursor-pointer"
                                  >
                                    <CheckCircle size={13} className="mr-1.5 text-emerald-600" /> Set Lunas (Tunai)
                                  </button>
                                  <button 
                                    onClick={() => handleSendWaReminder(b.id)}
                                    disabled={isLoading}
                                    className="text-emerald-700 hover:bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-300 text-xs font-bold transition shadow-xs flex items-center cursor-pointer"
                                    title="Kirim pengingat WhatsApp"
                                  >
                                    <MessageSquare size={13} className="mr-1.5 text-emerald-600" /> Kirim WA
                                  </button>
                                  <button 
                                    onClick={() => setBillModal(b)} 
                                    className="text-blue-700 hover:bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-300 text-xs font-bold transition shadow-xs flex items-center cursor-pointer"
                                  >
                                    <Edit size={13} className="mr-1.5 text-blue-600" /> Edit
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}

                        {pendingBillsList.length === 0 && (
                          <tr>
                            <td colSpan={6} className="p-10 text-center text-slate-400">
                              <CheckCircle size={40} className="mx-auto text-emerald-500 mb-2 opacity-80" />
                              <p className="font-bold text-slate-700 text-sm">Semua Tagihan Sewa Lunas!</p>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB HISTORY */}
            {paymentTab === 'history' && (
              <div className="space-y-3">
                {/* Format Kartu Vertikal Khusus HP */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {historyBillsList.map(b => {
                    const user = safeUsers.find(u => u.id === b.user_id);
                    const room = safeRooms.find(r => r.id === user?.room_id);
                    return (
                      <div key={b.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="font-bold text-slate-800 text-sm block">{user?.name || `User #${b.user_id}`}</span>
                            <span className="text-[11px] text-slate-400 font-medium">{room ? `Kamar ${room.number}` : '-'} · {formatDateSafe(b.created_at || b.due_date)}</span>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center">
                            LUNAS
                          </span>
                        </div>

                        <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-100">
                          <div>{renderPaymentBadge(b.payment_method, () => setChangeMethodModal(b))}</div>
                          <span className="font-black text-emerald-600 font-mono text-sm">Rp {Number(b.nominal).toLocaleString('id-ID')}</span>
                        </div>

                        <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-[11px]">
                          <span className="font-mono text-slate-400 truncate max-w-[180px]">{b.ref_id}</span>
                          <button 
                            onClick={() => handleDeleteHistory(b.id)}
                            className="text-rose-600 hover:bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 text-xs font-bold transition flex items-center cursor-pointer"
                          >
                            <Trash2 size={12} className="mr-1" /> Hapus
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {historyBillsList.length === 0 && (
                    <div className="bg-white p-8 rounded-2xl border text-center text-slate-400">
                      <History size={36} className="mx-auto text-slate-300 mb-2" />
                      <p className="font-bold text-slate-700 text-sm">Belum Ada Riwayat Transaksi</p>
                    </div>
                  )}
                </div>

                {/* Tabel Desktop Luas */}
                <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                        <tr>
                          <th className="p-4">Tanggal Pembayaran</th>
                          <th className="p-4">Penghuni & Kamar</th>
                          <th className="p-4">Ref TokoPay (Invoice)</th>
                          <th className="p-4">Metode Bayar</th>
                          <th className="p-4">Nominal Masuk</th>
                          <th className="p-4">Status</th>
                          <th className="p-4 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {historyBillsList.map(b => {
                          const user = safeUsers.find(u => u.id === b.user_id);
                          const room = safeRooms.find(r => r.id === user?.room_id);
                          return (
                            <tr key={b.id} className="hover:bg-slate-50/80 transition">
                              <td className="p-4 text-slate-600">
                                {formatDateSafe(b.created_at || b.due_date)}
                              </td>
                              <td className="p-4">
                                <span className="font-bold text-slate-800 text-sm block">{user?.name || `User #${b.user_id}`}</span>
                                <span className="text-[11px] text-slate-400 font-medium">{room ? `Kamar ${room.number}` : '-'}</span>
                              </td>
                              <td className="p-4 font-mono font-bold text-slate-700 text-xs">
                                <span className="bg-slate-100 text-slate-800 px-2.5 py-1 rounded-md border border-slate-200">
                                  {b.ref_id}
                                </span>
                              </td>
                              <td className="p-4">
                                {renderPaymentBadge(b.payment_method, () => setChangeMethodModal(b))}
                              </td>
                              <td className="p-4 font-black text-emerald-600 font-mono text-sm">
                                Rp {Number(b.nominal).toLocaleString('id-ID')}
                              </td>
                              <td className="p-4">
                                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 inline-flex items-center">
                                  <CheckCircle size={12} className="mr-1.5 text-emerald-600" /> LUNAS
                                </span>
                              </td>
                              <td className="p-4 text-center">
                                <button 
                                  onClick={() => handleDeleteHistory(b.id)} 
                                  className="text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-bold transition shadow-xs inline-flex items-center cursor-pointer"
                                >
                                  <Trash2 size={13} className="mr-1.5" /> Hapus
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* VIEW: BUKU PENGELUARAN */}
        {view === 'admin_expenses' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2">
              <div>
                <h3 className="font-black text-lg sm:text-xl text-slate-800">Catatan Pengeluaran Kos</h3>
                <p className="text-xs text-slate-500">Mencatat biaya listrik, air, internet, perbaikan, dan kebersihan</p>
              </div>
              <button 
                onClick={() => setExpenseModal(true)} 
                className="w-full sm:w-auto bg-rose-600 text-white px-4 py-2.5 rounded-xl font-bold flex items-center justify-center shadow-md hover:bg-rose-700 transition text-xs sm:text-sm cursor-pointer"
              >
                <Plus size={16} className="mr-1.5" /> Catat Pengeluaran Baru
              </button>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm whitespace-nowrap">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="p-3.5 sm:p-4">Tanggal</th>
                    <th className="p-3.5 sm:p-4">Keperluan / Keterangan</th>
                    <th className="p-3.5 sm:p-4">Kategori</th>
                    <th className="p-3.5 sm:p-4">Nominal</th>
                    <th className="p-3.5 sm:p-4">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {safeExpenses.map(exp => (
                    <tr key={exp.id} className="hover:bg-slate-50">
                      <td className="p-3.5 sm:p-4 text-slate-500">{formatDateSafe(exp.expense_date || exp.created_at)}</td>
                      <td className="p-3.5 sm:p-4 font-bold text-slate-800">{exp.title}</td>
                      <td className="p-3.5 sm:p-4"><span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">{exp.category}</span></td>
                      <td className="p-3.5 sm:p-4 font-black text-rose-600">Rp {Number(exp.nominal).toLocaleString('id-ID')}</td>
                      <td className="p-3.5 sm:p-4">
                        <button onClick={() => handleDeleteExpense(exp.id)} className="text-rose-600 hover:bg-rose-50 p-2 rounded-lg transition cursor-pointer">
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {safeExpenses.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">Belum ada catatan pengeluaran.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW: KELOLA USER & DOKUMEN IDENTITAS */}
        {view === 'admin_users' && (() => {
          const nonAdminUsers = safeUsers.filter(u => !u.role || u.role === 'resident' || u.role !== 'admin');

          const sortedAdminUsers = [...nonAdminUsers].sort((a, b) => {
            const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
            if (timeA && timeB && timeA !== timeB) return timeB - timeA;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
          });

          const searchedUsers = sortedAdminUsers.filter(u => {
            const q = userSearchQuery.toLowerCase().trim();
            if (q) {
              const nameMatch = (u.name || '').toLowerCase().includes(q);
              const userMatch = (u.username || '').toLowerCase().includes(q);
              const phoneMatch = (u.phone || '').toLowerCase().includes(q);
              const emailMatch = (u.email || '').toLowerCase().includes(q);
              if (!nameMatch && !userMatch && !phoneMatch && !emailMatch) return false;
            }
            if (userFilterTab === 'no_room') return !u.room_id;
            if (userFilterTab === 'has_room') return Boolean(u.room_id);
            if (userFilterTab === 'active') return Boolean(u.is_fingerprint_active);
            return true;
          });

          const totalUserCount = nonAdminUsers.length;
          const noRoomCount = nonAdminUsers.filter(u => !u.room_id).length;
          const hasRoomCount = nonAdminUsers.filter(u => Boolean(u.room_id)).length;
          const activeAccessCount = nonAdminUsers.filter(u => Boolean(u.is_fingerprint_active)).length;

          return (
            <div className="space-y-4 md:space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-800 flex items-center">
                    <Users className="mr-2 text-blue-600" size={22} /> Kelola Akun & Dokumen Penghuni
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Verifikasi foto wajah/KTP/KK, penetapan kamar, kontrol sidik jari, dan edit akun
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminUserModal({ type: 'add', data: {} })}
                  className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center shadow-md shadow-blue-600/20 transition cursor-pointer"
                >
                  <UserPlus size={14} className="mr-1.5" /> Tambah Pengguna Baru
                </button>
              </div>

              {/* 4 Mini Kartu Ringkasan */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                    <Users size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total User</span>
                    <span className="text-base font-black text-slate-800">{totalUserCount}</span>
                  </div>
                </div>

                <div className="bg-white p-3 rounded-xl border border-amber-200/80 bg-amber-50/20 shadow-xs flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center flex-shrink-0">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">Belum Kamar</span>
                    <span className="text-base font-black text-amber-600">{noRoomCount} akun</span>
                  </div>
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
                    <DoorOpen size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Punya Kamar</span>
                    <span className="text-base font-black text-slate-800">{hasRoomCount}</span>
                  </div>
                </div>

                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0">
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Akses Aktif</span>
                    <span className="text-base font-black text-slate-800">{activeAccessCount}</span>
                  </div>
                </div>
              </div>

              {/* Search & Tab Filter */}
              <div className="bg-white p-3 sm:p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    placeholder="Cari nama, username, atau nomor WA..."
                    className="w-full pl-9 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 transition"
                  />
                  {userSearchQuery && (
                    <button
                      onClick={() => setUserSearchQuery('')}
                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-bold overflow-x-auto whitespace-nowrap">
                  <button
                    onClick={() => setUserFilterTab('all')}
                    className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer ${userFilterTab === 'all' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    Semua ({nonAdminUsers.length})
                  </button>
                  <button
                    onClick={() => setUserFilterTab('no_room')}
                    className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer ${userFilterTab === 'no_room' ? 'bg-white text-amber-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    Belum Kamar ({noRoomCount})
                  </button>
                  <button
                    onClick={() => setUserFilterTab('has_room')}
                    className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer ${userFilterTab === 'has_room' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    Punya Kamar ({hasRoomCount})
                  </button>
                </div>
              </div>

              {/* Format Kartu Vertikal Khusus HP */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {searchedUsers.map((u) => {
                  const room = safeRooms.find(r => r.id === u.room_id || String(r.number).trim() === String(u.room_id).trim());
                  const isNewUser = !u.room_id;
                  const cleanPhone = (u.phone || '').replace(/\D/g, '');
                  const waLink = cleanPhone ? (cleanPhone.startsWith('0') ? `https://wa.me/62${cleanPhone.slice(1)}` : `https://wa.me/${cleanPhone}`) : null;
                  const docCount = (u.has_face ? 1 : 0) + (u.has_ktp ? 1 : 0) + (u.has_kk ? 1 : 0);

                  return (
                    <div key={u.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-black text-sm border border-blue-200/60 shadow-xs flex-shrink-0">
                            {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-800 text-sm leading-tight">{u.name}</span>
                              {isNewUser && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-100 text-amber-800 border border-amber-200">
                                  Baru
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400 font-mono">@{u.username}</span>
                          </div>
                        </div>

                        {u.is_fingerprint_active ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Aktif
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Terkunci
                          </span>
                        )}
                      </div>

                      <div className="p-2.5 bg-slate-50 rounded-xl space-y-1.5 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 text-[11px]">Kamar:</span>
                          {room ? (
                            <span className="font-bold text-blue-700">Kamar {room.number}</span>
                          ) : (
                            <span className="text-amber-600 font-semibold text-[11px]">Belum Pilih Kamar</span>
                          )}
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 text-[11px]">WhatsApp:</span>
                          {u.phone ? (
                            <a href={waLink || '#'} target="_blank" rel="noreferrer" className="text-emerald-700 font-semibold underline">
                              {u.phone}
                            </a>
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">-</span>
                          )}
                        </div>
                        <div className="flex justify-between items-center text-[10px] text-slate-400">
                          <span>Tata Tertib:</span>
                          <span className={u.agreed_rules ? 'text-emerald-600 font-bold' : 'text-amber-600 font-semibold'}>
                            {u.agreed_rules ? 'Sudah Setuju' : 'Belum Setuju'}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-200/70">
                          <span className="text-slate-400">Password:</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-slate-700">
                              {visiblePasswords[u.id] ? (u.password || '-') : '••••••••'}
                            </span>
                            <button
                              type="button"
                              onClick={() => togglePasswordVisibility(u.id)}
                              className="text-slate-400 hover:text-blue-600 transition cursor-pointer"
                              title={visiblePasswords[u.id] ? 'Sembunyikan Password' : 'Lihat Password'}
                            >
                              {visiblePasswords[u.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => fetchUserDocuments(u.id, u)}
                          className="py-2 px-2 rounded-xl text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 text-center cursor-pointer flex items-center justify-center gap-1"
                        >
                          <ImageIcon size={12} /> Lihat Dokumen ({docCount}/3)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleUserAccess(u)}
                          className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition text-center cursor-pointer ${
                            u.is_fingerprint_active
                              ? 'bg-rose-50 text-rose-600 border-rose-200'
                              : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                          }`}
                        >
                          {u.is_fingerprint_active ? 'Kunci Pintu' : 'Buka Pintu'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAdminUserModal({ type: 'edit', data: u })}
                          className="py-2 px-2 rounded-xl text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 text-center cursor-pointer"
                        >
                          Edit Profil
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteUserModal(u)}
                          className="py-2 px-2 rounded-xl text-[11px] font-bold bg-slate-100 text-rose-600 border border-slate-200 text-center cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  );
                })}

                {searchedUsers.length === 0 && (
                  <div className="bg-white p-8 rounded-2xl border text-center text-slate-400">
                    <Users size={36} className="mx-auto text-slate-300 mb-2" />
                    <p className="font-bold text-slate-700 text-sm">Pengguna Tidak Ditemukan</p>
                  </div>
                )}
              </div>

              {/* Tabel Desktop Luas */}
              <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-50/80 text-slate-600 font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-3.5 text-center w-12">No</th>
                        <th className="p-3.5">Akun Penghuni</th>
                        <th className="p-3.5">Kontak & WhatsApp</th>
                        <th className="p-3.5">Kamar Ditempati</th>
                        <th className="p-3.5">Dokumen & Tata Tertib</th>
                        <th className="p-3.5">Status Akses & Sidik Jari</th>
                        <th className="p-3.5 text-center w-36">Aksi Pengelola</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {searchedUsers.map((u, idx) => {
                        const room = safeRooms.find(r => r.id === u.room_id || String(r.number).trim() === String(u.room_id).trim());
                        const isNewUser = !u.room_id;
                        const cleanPhone = (u.phone || '').replace(/\D/g, '');
                        const waLink = cleanPhone ? (cleanPhone.startsWith('0') ? `https://wa.me/62${cleanPhone.slice(1)}` : `https://wa.me/${cleanPhone}`) : null;
                        const docCount = (u.has_face ? 1 : 0) + (u.has_ktp ? 1 : 0) + (u.has_kk ? 1 : 0);

                        return (
                          <tr key={u.id} className="hover:bg-slate-50/80 transition">
                            <td className="p-3.5 text-center text-slate-400 font-mono">{idx + 1}</td>

                            <td className="p-3.5">
                              <div className="flex items-center space-x-3">
                                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-black text-sm border border-blue-200/60 shadow-xs flex-shrink-0">
                                  {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                                </div>
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-slate-800 text-sm">{u.name}</span>
                                    {isNewUser && (
                                      <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200">
                                        Baru
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-400 font-mono block">@{u.username}</span>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="text-[11px] text-slate-500 font-mono">
                                      Pass: <strong className="text-slate-700">{visiblePasswords[u.id] ? (u.password || '-') : '••••••••'}</strong>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => togglePasswordVisibility(u.id)}
                                      className="text-slate-400 hover:text-blue-600 transition cursor-pointer"
                                      title={visiblePasswords[u.id] ? 'Sembunyikan Password' : 'Lihat Password'}
                                    >
                                      {visiblePasswords[u.id] ? <EyeOff size={12} /> : <Eye size={12} />}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="p-3.5">
                              <div className="space-y-0.5">
                                {u.phone ? (
                                  <a
                                    href={waLink || '#'}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1"
                                  >
                                    <Phone size={12} className="text-emerald-500" />
                                    <span>{u.phone}</span>
                                  </a>
                                ) : (
                                  <span className="text-slate-400 italic text-[11px]">Belum ada WA</span>
                                )}
                                {u.email && <span className="text-[11px] text-slate-400 block truncate max-w-xs">{u.email}</span>}
                              </div>
                            </td>

                            <td className="p-3.5">
                              {room ? (
                                <div className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs">
                                  <DoorOpen size={13} className="mr-1.5 text-blue-600" />
                                  Kamar {room.number}
                                </div>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                  <Clock size={12} className="mr-1 text-amber-500" />
                                  Belum Pilih Kamar
                                </span>
                              )}
                            </td>

                            {/* Kolom Dokumen (Wajah, KTP, KK) & Persetujuan Peraturan Kos */}
                            <td className="p-3.5">
                              <div className="flex flex-col gap-1">
                                <button
                                  type="button"
                                  onClick={() => fetchUserDocuments(u.id, u)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center w-fit transition cursor-pointer ${
                                    docCount === 3 
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' 
                                      : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                  }`}
                                >
                                  <FileCheck size={12} className="mr-1.5" />
                                  Dokumen ({docCount}/3)
                                </button>
                                <span className={`text-[10px] font-semibold ${u.agreed_rules ? 'text-emerald-600' : 'text-slate-400'}`}>
                                  {u.agreed_rules ? '✓ Setuju Peraturan Kos' : '• Belum Setuju Aturan'}
                                </span>
                              </div>
                            </td>

                            <td className="p-3.5">
                              <div className="space-y-1">
                                {u.is_fingerprint_active ? (
                                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center">
                                    <CheckCircle size={11} className="mr-1 text-emerald-600" /> Akses Aktif (Lunas)
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center">
                                    <XCircle size={11} className="mr-1 text-rose-600" /> Terkunci
                                  </span>
                                )}
                                <span className="text-[10px] text-slate-400 block">
                                  Sensor: {u.fingerprint_id ? `ID #${u.fingerprint_id}` : 'Belum Rekam Jari'}
                                </span>
                              </div>
                            </td>

                            <td className="p-3.5 text-center">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => fetchUserDocuments(u.id, u)}
                                  className="p-1.5 rounded-lg bg-amber-50 text-amber-600 border border-amber-200 hover:bg-amber-100 transition cursor-pointer"
                                  title="Lihat Foto Profil, Foto KTP & Foto KK"
                                >
                                  <ImageIcon size={14} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleToggleUserAccess(u)}
                                  disabled={isLoading}
                                  className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                    u.is_fingerprint_active
                                      ? 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100'
                                      : 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100'
                                  }`}
                                  title={u.is_fingerprint_active ? 'Kunci Akses Pintu' : 'Buka Akses Pintu'}
                                >
                                  {u.is_fingerprint_active ? <Lock size={14} /> : <Unlock size={14} />}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setAdminUserModal({ type: 'edit', data: u })}
                                  className="p-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100 transition cursor-pointer"
                                  title="Edit Akun"
                                >
                                  <Edit size={14} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setDeleteUserModal(u)}
                                  className="p-1.5 rounded-lg bg-slate-50 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 transition cursor-pointer"
                                  title="Hapus Akun"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()}

        {/* VIEW: LAPORAN KEUANGAN LENGKAP & EKSPOR CETAK/PDF */}
        {view === 'admin_reports' && (
          <div className="space-y-4 md:space-y-6 printable-report">
            {/* Header di Layar */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 print:hidden">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-800">Laporan Keuangan</h2>
                <p className="text-xs text-slate-500 font-medium">Ringkasan pemasukan & pengeluaran kos</p>
              </div>
            </div>

            {/* Filter Rentang Tanggal & Tombol Aksi */}
            <div className="bg-white p-3.5 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 print:hidden">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                  <span className="text-[9px] font-bold text-slate-400 uppercase mr-1.5">DARI</span>
                  <input 
                    type="date" 
                    value={reportStartDate} 
                    onChange={(e) => setReportStartDate(e.target.value)}
                    className="bg-transparent font-semibold text-slate-700 outline-none text-xs"
                  />
                </div>
                <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                  <span className="text-[9px] font-bold text-slate-400 uppercase mr-1.5">SAMPAI</span>
                  <input 
                    type="date" 
                    value={reportEndDate} 
                    onChange={(e) => setReportEndDate(e.target.value)}
                    className="bg-transparent font-semibold text-slate-700 outline-none text-xs"
                  />
                </div>
                <button 
                  onClick={handleApplyReportFilter}
                  className="bg-[#2c3e50] hover:bg-[#1a252f] text-white px-3.5 py-2 rounded-xl font-bold flex items-center transition shadow-sm cursor-pointer text-xs"
                >
                  <Search size={13} className="mr-1" /> Terapkan
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button 
                  onClick={handleExportExcel}
                  className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl font-bold text-xs flex items-center justify-center shadow-md shadow-emerald-600/20 transition cursor-pointer"
                >
                  <FileSpreadsheet size={14} className="mr-1.5" /> Export Excel
                </button>
                <button 
                  onClick={handlePrintReport}
                  className="flex-1 sm:flex-none bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2 rounded-xl font-bold text-xs flex items-center justify-center shadow-xs transition cursor-pointer"
                >
                  <Printer size={14} className="mr-1.5 text-slate-500" /> Cetak / PDF
                </button>
              </div>
            </div>

            {/* 4 KARTU METRIK RINGKASAN */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 print:hidden">
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 mb-2">
                  <div className="w-6 h-6 rounded-lg bg-sky-50 flex items-center justify-center text-sky-500">
                    <TrendingUp size={13} />
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">PEMASUKAN</span>
                </div>
                <div>
                  <div className="text-base sm:text-2xl font-black text-slate-800 tracking-tight mb-0.5">
                    Rp {reportPemasukan.toLocaleString('id-ID')}
                  </div>
                  <span className="text-[10px] text-slate-400">{filteredReportBills.length} lunas</span>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 mb-2">
                  <div className="w-6 h-6 rounded-lg bg-rose-50 flex items-center justify-center text-rose-500">
                    <TrendingDown size={13} />
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">PENGELUARAN</span>
                </div>
                <div>
                  <div className="text-base sm:text-2xl font-black text-slate-800 tracking-tight mb-0.5">
                    Rp {reportPengeluaran.toLocaleString('id-ID')}
                  </div>
                  <span className="text-[10px] text-slate-400">{filteredReportExpenses.length} item</span>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 mb-2">
                  <div className="w-6 h-6 rounded-lg bg-amber-50 flex items-center justify-center text-amber-500">
                    <Wallet size={13} />
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">UANG MUKA</span>
                </div>
                <div>
                  <div className="text-base sm:text-2xl font-black text-slate-800 tracking-tight mb-0.5">Rp 0</div>
                  <span className="text-[10px] text-slate-400">0 penyewa</span>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 mb-2">
                  <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${reportKeuntunganBersih >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                    <Receipt size={13} />
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">LABA BERSIH</span>
                </div>
                <div>
                  <div className={`text-base sm:text-2xl font-black tracking-tight mb-0.5 ${reportKeuntunganBersih < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {reportKeuntunganBersih < 0 ? `-Rp ${Math.abs(reportKeuntunganBersih).toLocaleString('id-ID')}` : `Rp ${reportKeuntunganBersih.toLocaleString('id-ID')}`}
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {formatDateSafe(appliedStartDate)} – {formatDateSafe(appliedEndDate)}
                  </span>
                </div>
              </div>
            </div>

            {/* GRAFIK TREN 6 BULAN TERAKHIR */}
            <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200 print:hidden">
              <div className="mb-4">
                <h3 className="font-bold text-sm sm:text-base text-slate-800">Tren 6 Bulan Terakhir</h3>
                <p className="text-xs text-slate-400 mt-0.5">Pemasukan, pengeluaran, dan keuntungan bersih per bulan</p>
              </div>

              <div className="h-52 sm:h-64 flex items-end justify-between gap-2 sm:gap-6 pt-4 pb-2 border-b border-slate-100">
                {trendData.map((item, idx) => {
                  const incomeHeight = Math.max(6, Math.min(100, Math.round((item.income / maxTrendVal) * 100)));
                  const expenseHeight = Math.max(6, Math.min(100, Math.round((item.expense / maxTrendVal) * 100)));
                  const profitHeight = Math.max(6, Math.min(100, Math.round((Math.max(0, item.profit) / maxTrendVal) * 100)));

                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group">
                      <div className="w-full flex items-end justify-center gap-1 sm:gap-2 h-full">
                        <div 
                          className="w-2.5 sm:w-5 bg-sky-400 rounded-t-md transition-all hover:bg-sky-500" 
                          style={{ height: `${incomeHeight}%` }}
                          title={`Pemasukan: Rp ${item.income.toLocaleString('id-ID')}`}
                        ></div>
                        <div 
                          className="w-2.5 sm:w-5 bg-rose-400 rounded-t-md transition-all hover:bg-rose-500" 
                          style={{ height: `${expenseHeight}%` }}
                          title={`Pengeluaran: Rp ${item.expense.toLocaleString('id-ID')}`}
                        ></div>
                        <div 
                          className="w-2.5 sm:w-5 bg-[#2c3e50] rounded-t-md transition-all hover:bg-slate-900" 
                          style={{ height: `${profitHeight}%` }}
                          title={`Keuntungan: Rp ${item.profit.toLocaleString('id-ID')}`}
                        ></div>
                      </div>
                      <span className="text-[10px] sm:text-xs text-slate-400 font-medium mt-2 whitespace-nowrap">
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 mt-3 pt-1 text-xs font-semibold text-slate-600">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-[#2c3e50]"></span>
                  <span>Keuntungan</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-sky-400"></span>
                  <span>Pemasukan</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-rose-400"></span>
                  <span>Pengeluaran</span>
                </div>
              </div>
            </div>

            {/* TABEL BUKU KAS GABUNGAN DI LAYAR */}
            <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200 print:hidden">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
                <div>
                  <h4 className="font-black text-slate-800 text-sm sm:text-base flex items-center">
                    <FileSpreadsheet className="mr-2 text-emerald-600" size={18} /> Buku Kas Mutasi Keuangan (Pratinjau Spreadsheet)
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">Rincian mutasi kas lengkap dengan channel pembayaran anak kos</p>
                </div>
                <button
                  onClick={handleExportExcel}
                  className="text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg flex items-center transition cursor-pointer"
                >
                  <Download size={14} className="mr-1.5" /> Unduh .XLS
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3 text-center w-12">No</th>
                      <th className="p-3">Tanggal</th>
                      <th className="p-3 text-center">Tipe</th>
                      <th className="p-3">Kamar / Kategori</th>
                      <th className="p-3">Keterangan / Penghuni</th>
                      <th className="p-3 text-center">Metode Bayar</th>
                      <th className="p-3 text-right">Pemasukan</th>
                      <th className="p-3 text-right">Pengeluaran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {combinedReportTransactions.map((t, idx) => (
                      <tr key={t.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                        <td className="p-3 text-slate-600">{formatDateSafe(t.date)}</td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            t.type === 'Pemasukan' ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}>
                            {t.type}
                          </span>
                        </td>
                        <td className="p-3 font-semibold text-slate-700">{t.category}</td>
                        <td className="p-3 text-slate-600">{t.description}</td>
                        <td className="p-3 text-center">
                          {renderPaymentBadge(t.paymentMethod)}
                        </td>
                        <td className="p-3 text-right font-black text-sky-600 font-mono">
                          {t.income > 0 ? `Rp ${t.income.toLocaleString('id-ID')}` : '-'}
                        </td>
                        <td className="p-3 text-right font-black text-rose-600 font-mono">
                          {t.expense > 0 ? `Rp ${t.expense.toLocaleString('id-ID')}` : '-'}
                        </td>
                      </tr>
                    ))}

                    {combinedReportTransactions.length === 0 && (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-400">
                          Tidak ada transaksi yang tercatat pada rentang tanggal ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {combinedReportTransactions.length > 0 && (
                    <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-slate-800">
                      <tr>
                        <td colSpan={6} className="p-3 text-right uppercase tracking-wider text-[11px]">Total Kas:</td>
                        <td className="p-3 text-right font-black text-sky-600 font-mono">Rp {reportPemasukan.toLocaleString('id-ID')}</td>
                        <td className="p-3 text-right font-black text-rose-600 font-mono">Rp {reportPengeluaran.toLocaleString('id-ID')}</td>
                      </tr>
                      <tr className="bg-slate-100/70 border-t border-slate-200">
                        <td colSpan={6} className="p-3 text-right uppercase tracking-wider text-[11px]">Keuntungan Bersih:</td>
                        <td colSpan={2} className={`p-3 text-right font-black text-sm font-mono ${reportKeuntunganBersih >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                          Rp {reportKeuntunganBersih.toLocaleString('id-ID')}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* TABEL KOMPARASI: PEMASUKAN SEWA VS PENGELUARAN */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 print:hidden">
              <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200">
                <h4 className="font-bold text-slate-800 text-sm mb-3 flex items-center justify-between">
                  <span>Pemasukan Sewa (Lunas)</span>
                  <span className="text-xs text-slate-400 font-normal">{filteredReportBills.length} data</span>
                </h4>
                <div className="overflow-x-auto rounded-xl border border-slate-100">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b">
                      <tr>
                        <th className="p-2.5">Tanggal</th>
                        <th className="p-2.5">Penghuni</th>
                        <th className="p-2.5">Kamar</th>
                        <th className="p-2.5 text-right">Nominal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredReportBills.map(b => {
                        const user = safeUsers.find(u => u.id === b.user_id);
                        const room = safeRooms.find(r => r.id === user?.room_id);
                        return (
                          <tr key={b.id} className="hover:bg-slate-50/60">
                            <td className="p-2.5 text-slate-500">{formatDateSafe(b.created_at || b.due_date)}</td>
                            <td className="p-2.5 font-bold text-slate-800">{user?.name || `User #${b.user_id}`}</td>
                            <td className="p-2.5 text-slate-600">{room ? `Kmr ${room.number}` : '-'}</td>
                            <td className="p-2.5 font-black text-sky-600 text-right">Rp {Number(b.nominal).toLocaleString('id-ID')}</td>
                          </tr>
                        );
                      })}
                      {filteredReportBills.length === 0 && (
                        <tr>
                          <td colSpan={4} className="p-6 text-center text-slate-400">Tidak ada pemasukan pada rentang tanggal ini.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200">
                <h4 className="font-bold text-slate-800 text-sm mb-3 flex items-center justify-between">
                  <span>Rincian Pengeluaran</span>
                  <span className="text-xs text-slate-400 font-normal">{filteredReportExpenses.length} data</span>
                </h4>
                <div className="overflow-x-auto rounded-xl border border-slate-100">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b">
                      <tr>
                        <th className="p-2.5">Tanggal</th>
                        <th className="p-2.5">Keperluan</th>
                        <th className="p-2.5">Kategori</th>
                        <th className="p-2.5 text-right">Nominal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredReportExpenses.map(e => (
                        <tr key={e.id} className="hover:bg-slate-50/60">
                          <td className="p-2.5 text-slate-500">{formatDateSafe(e.expense_date || e.created_at)}</td>
                          <td className="p-2.5 font-bold text-slate-800">{e.title}</td>
                          <td className="p-2.5 text-slate-600"><span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 font-medium">{e.category}</span></td>
                          <td className="p-2.5 font-black text-rose-600 text-right">Rp {Number(e.nominal).toLocaleString('id-ID')}</td>
                        </tr>
                      ))}
                      {filteredReportExpenses.length === 0 && (
                        <tr>
                          <td colSpan={4} className="p-6 text-center text-slate-400">Tidak ada pengeluaran pada rentang tanggal ini.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* FORMAT CETAK DOKUMEN RESMI (HANYA SAAT CETAK / PDF) */}
            <div className="hidden print:block print-document-container p-2 text-black">
              <div className="text-center border-b-2 border-black pb-4 mb-5">
                <h1 className="text-2xl font-black uppercase tracking-wider">SMARTKOS MANAGEMENT SYSTEM</h1>
                <h2 className="text-base font-bold uppercase text-slate-700 mt-1">Laporan Rekapitulasi Arus Kas & Keuangan</h2>
                <div className="text-xs text-slate-600 mt-1 flex justify-center gap-4">
                  <span><strong>Periode:</strong> {formatDateSafe(appliedStartDate)} s/d {formatDateSafe(appliedEndDate)}</span>
                  <span>·</span>
                  <span><strong>Dicetak Pada:</strong> {formatDateSafe(new Date())}</span>
                </div>
              </div>

              <table className="w-full border-collapse border border-black mb-6 text-xs">
                <thead>
                  <tr className="bg-slate-200 text-black">
                    <th className="border border-black p-2.5 text-center font-bold">TOTAL PEMASUKAN</th>
                    <th className="border border-black p-2.5 text-center font-bold">TOTAL PENGELUARAN</th>
                    <th className="border border-black p-2.5 text-center font-bold">KEUNTUNGAN BERSIH</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="text-center text-sm font-black">
                    <td className="border border-black p-3 text-sky-900">Rp {reportPemasukan.toLocaleString('id-ID')}</td>
                    <td className="border border-black p-3 text-rose-900">Rp {reportPengeluaran.toLocaleString('id-ID')}</td>
                    <td className="border border-black p-3 text-emerald-900">Rp {reportKeuntunganBersih.toLocaleString('id-ID')}</td>
                  </tr>
                </tbody>
              </table>

              <div className="mb-8">
                <h3 className="text-xs font-bold uppercase tracking-wider mb-2">Rincian Mutasi Transaksi (Buku Kas Besar):</h3>
                <table className="w-full border-collapse border border-black text-[11px]">
                  <thead>
                    <tr className="bg-slate-200 text-black">
                      <th className="border border-black p-2 text-center w-10">No</th>
                      <th className="border border-black p-2 text-center w-24">Tanggal</th>
                      <th className="border border-black p-2 text-center w-20">Tipe</th>
                      <th className="border border-black p-2 text-left w-32">Kamar / Kategori</th>
                      <th className="border border-black p-2 text-left">Keterangan / Penghuni</th>
                      <th className="border border-black p-2 text-center w-24">Metode Bayar</th>
                      <th className="border border-black p-2 text-right w-24">Pemasukan</th>
                      <th className="border border-black p-2 text-right w-24">Pengeluaran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combinedReportTransactions.map((t, idx) => (
                      <tr key={t.id} className="border-b border-black">
                        <td className="border border-black p-1.5 text-center font-mono">{idx + 1}</td>
                        <td className="border border-black p-1.5 text-center">{t.date}</td>
                        <td className="border border-black p-1.5 text-center font-bold">{t.type}</td>
                        <td className="border border-black p-1.5">{t.category}</td>
                        <td className="border border-black p-1.5">{t.description}</td>
                        <td className="border border-black p-1.5 text-center font-semibold">{t.paymentMethod}</td>
                        <td className="border border-black p-1.5 text-right font-mono font-semibold">
                          {t.income > 0 ? `Rp ${t.income.toLocaleString('id-ID')}` : '-'}
                        </td>
                        <td className="border border-black p-1.5 text-right font-mono font-semibold">
                          {t.expense > 0 ? `Rp ${t.expense.toLocaleString('id-ID')}` : '-'}
                        </td>
                      </tr>
                    ))}

                    {combinedReportTransactions.length === 0 && (
                      <tr>
                        <td colSpan={8} className="border border-black p-4 text-center">
                          Tidak ada catatan transaksi pada periode yang dipilih.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold">
                      <td colSpan={6} className="border border-black p-2 text-right uppercase">TOTAL KESELURUHAN:</td>
                      <td className="border border-black p-2 text-right font-mono">Rp {reportPemasukan.toLocaleString('id-ID')}</td>
                      <td className="border border-black p-2 text-right font-mono">Rp {reportPengeluaran.toLocaleString('id-ID')}</td>
                    </tr>
                    <tr className="bg-slate-200 font-black text-xs">
                      <td colSpan={6} className="border border-black p-2.5 text-right uppercase">SALDO AKHIR (LABA BERSIH):</td>
                      <td colSpan={2} className="border border-black p-2.5 text-right font-mono text-sm">
                        Rp {reportKeuntunganBersih.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="flex justify-end pt-4">
                <div className="text-center w-56 text-xs">
                  <p className="text-slate-700">Pengelola SmartKos,</p>
                  <div className="h-20"></div>
                  <p className="font-bold border-b border-black pb-1 uppercase">{currentUser?.name || 'Administrator'}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Penanggung Jawab Keuangan</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: PERATURAN & UNDANG-UNDANG KOS (ADMIN) */}
        {view === 'admin_rules' && (
          <div className="space-y-4 sm:space-y-6 max-w-4xl">
            <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-slate-800 flex items-center">
                  <Scale className="mr-2.5 text-blue-600" size={22} /> Undang-Undang & Peraturan Kos
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Atur pasal-pasal peraturan kos yang wajib dibaca dan disetujui penghuni
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingRules(!isEditingRules)}
                className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center shadow-md cursor-pointer"
              >
                <Edit size={14} className="mr-1.5" /> {isEditingRules ? 'Batal Edit' : 'Edit Isi Peraturan'}
              </button>
            </div>

            {isEditingRules ? (
              <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-[11px] text-blue-800">
                  <strong>Tips Format Otomatis:</strong> Awali setiap bagian dengan <code>PASAL 1: JUDUL PASAL</code> agar otomatis tampil sebagai kartu terpisah yang rapi di HP.
                </div>
                <textarea
                  rows={16}
                  value={kosRulesText}
                  onChange={(e) => setKosRulesText(e.target.value)}
                  className="w-full p-3.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-slate-50 font-sans leading-relaxed outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingRules(false)}
                    className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveKosRules}
                    disabled={isLoading}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center shadow-md cursor-pointer"
                  >
                    <Save size={15} className="mr-1.5" /> Simpan Peraturan
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                {parseKosRulesToCards(kosRulesText).map((card, cIdx) => (
                  <div
                    key={cIdx}
                    className="bg-white p-4 sm:p-5 rounded-2xl shadow-xs border border-slate-200/90 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-2.5 pb-2.5 border-b border-slate-100">
                        <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black bg-blue-600 text-white tracking-wider uppercase flex-shrink-0">
                          {card.badge}
                        </span>
                        <h4 className="font-black text-slate-800 text-xs sm:text-sm leading-snug">
                          {card.title}
                        </h4>
                      </div>
                      <ul className="space-y-2.5">
                        {card.points.map((pt, pIdx) => (
                          <li key={pIdx} className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                            <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">
                              {pIdx + 1}
                            </span>
                            <span className="flex-1">{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Daftar Status Persetujuan Penghuni */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
              <h4 className="font-bold text-slate-800 text-sm mb-3">Status Persetujuan Peraturan Kos Penghuni</h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b">
                    <tr>
                      <th className="p-3">Nama Penghuni</th>
                      <th className="p-3">Kamar</th>
                      <th className="p-3">Status Persetujuan</th>
                      <th className="p-3">Waktu Disetujui</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {safeUsers.filter(u => u.role !== 'admin').map(u => {
                      const room = safeRooms.find(r => r.id === u.room_id);
                      return (
                        <tr key={u.id}>
                          <td className="p-3 font-bold text-slate-800">{u.name}</td>
                          <td className="p-3 text-slate-600">{room ? `Kamar ${room.number}` : '-'}</td>
                          <td className="p-3">
                            {u.agreed_rules ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center">
                                <CheckCircle size={11} className="mr-1" /> Sudah Menyetujui
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                Belum Menyetujui
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-slate-500">{u.agreed_rules_at ? new Date(u.agreed_rules_at).toLocaleString('id-ID') : '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: LOG PINTU (DENGAN PEMBATAS KOTAK & STICKY HEADER) */}
        {view === 'admin_logs' && (
          <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
              <div>
                <h3 className="font-bold text-base sm:text-lg flex items-center">
                  <FileText className="mr-2 text-blue-600"/> Log Akses Pintu (Fingerprint)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Menampilkan {safeLogs.length} catatan aktivitas sistem & akses pintu
                </p>
              </div>
              <button onClick={handleClearLogs} className="bg-red-50 text-red-600 border border-red-200 px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-red-100 flex items-center shadow-xs cursor-pointer">
                <Trash2 size={13} className="mr-1"/> Kosongkan Log
              </button>
            </div>
            <div className="max-h-[420px] sm:max-h-[480px] overflow-y-auto overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-slate-100 border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
                  <tr>
                    <th className="p-3 text-slate-700 font-bold">Waktu</th>
                    <th className="p-3 text-slate-700 font-bold">User</th>
                    <th className="p-3 text-slate-700 font-bold">Pesan Sistem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {safeLogs.map(l => (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="p-3 whitespace-nowrap text-slate-500">{new Date(l.timestamp).toLocaleString()}</td>
                      <td className="p-3 font-bold text-slate-800">{safeUsers.find(u => u.id === l.user_id)?.name || 'Unknown'}</td>
                      <td className="p-3 text-slate-600">{l.action}</td>
                    </tr>
                  ))}
                  {safeLogs.length === 0 && (
                    <tr>
                      <td colSpan={3} className="p-8 text-center text-slate-400">
                        Belum ada catatan log aktivitas yang tersimpan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW: PENGATURAN */}
        {view === 'admin_settings' && (
          <div className="space-y-4 max-w-4xl">
            <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-800 flex items-center">
                    <Settings className="mr-2 text-blue-600" size={22}/> Pengaturan Sistem
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">TokoPay (QRIS), Perangkat IoT, dan Fonnte WhatsApp</p>
                </div>

                <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-bold overflow-x-auto w-full sm:w-auto">
                  <button 
                    onClick={() => setSettingsTab('tokopay')} 
                    className={`flex-1 sm:flex-none px-3 py-2 rounded-lg flex items-center justify-center transition cursor-pointer whitespace-nowrap ${settingsTab === 'tokopay' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    TokoPay
                  </button>
                  <button 
                    onClick={() => setSettingsTab('devices')} 
                    className={`flex-1 sm:flex-none px-3 py-2 rounded-lg flex items-center justify-center transition cursor-pointer whitespace-nowrap ${settingsTab === 'devices' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    Perangkat
                  </button>
                  <button 
                    onClick={() => setSettingsTab('fonnte')} 
                    className={`flex-1 sm:flex-none px-3 py-2 rounded-lg flex items-center justify-center transition cursor-pointer whitespace-nowrap ${settingsTab === 'fonnte' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    WhatsApp (Fonnte)
                  </button>
                </div>
              </div>
            </div>

            {settingsTab === 'tokopay' && (
              <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200">
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">Merchant ID TokoPay</label>
                    <input type="text" name="merchant_id" defaultValue={settings.tokopay_merchant_id} placeholder="M240101XXXXX" className="w-full p-2.5 sm:p-3 border rounded-xl bg-slate-50 text-xs sm:text-sm font-mono outline-none" required />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">Secret Key TokoPay</label>
                    <input type="password" name="secret_key" defaultValue={settings.tokopay_secret_key} placeholder="Secret Key" className="w-full p-2.5 sm:p-3 border rounded-xl bg-slate-50 text-xs sm:text-sm font-mono outline-none" required />
                  </div>
                  <div className="pt-2 flex flex-col sm:flex-row gap-2">
                    <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md transition cursor-pointer">
                      Simpan Konfigurasi TokoPay
                    </button>
                    <button type="button" onClick={handleTestTokoPay} className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm border transition cursor-pointer">
                      Uji Koneksi API
                    </button>
                  </div>
                </form>
              </div>
            )}

            {settingsTab === 'fonnte' && (
              <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <form onSubmit={handleSaveSettings} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">Fonnte API Token</label>
                    <input type="text" name="fonnte_token" defaultValue={(settings as any).fonnte_token || ''} placeholder="Token Fonnte" className="w-full p-2.5 sm:p-3 border rounded-xl bg-slate-50 text-xs sm:text-sm font-mono outline-none" required />
                  </div>
                  <button type="submit" disabled={isLoading} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md transition cursor-pointer">
                    Simpan Token Fonnte
                  </button>
                </form>

                <div className="pt-3 border-t border-slate-100">
                  <h5 className="font-bold text-xs text-slate-700 mb-2">Uji Kirim Pesan WhatsApp</h5>
                  <div className="flex flex-col sm:flex-row items-stretch gap-2 max-w-md">
                    <input type="tel" value={testWaPhone} onChange={(e) => setTestWaPhone(e.target.value)} placeholder="08123xxxxxx" className="p-2.5 text-xs border rounded-xl bg-slate-50 flex-1 outline-none font-medium" />
                    <button type="button" onClick={handleTestFonnte} disabled={isLoading} className="bg-slate-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer">
                      <Send size={13} className="mr-1.5" /> Kirim Pesan Tes
                    </button>
                  </div>
                </div>
              </div>
            )}

            {settingsTab === 'devices' && (
              <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-50 text-slate-600 font-bold border-b">
                      <tr>
                        <th className="p-3">Kamar</th>
                        <th className="p-3">Device ID (ESP8266)</th>
                        <th className="p-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortedRooms.map(r => (
                        <tr key={r.id}>
                          <td className="p-3 font-bold text-slate-800">Kamar {r.number}</td>
                          <td className="p-3">
                            <form onSubmit={(e: any) => { e.preventDefault(); handleSaveDevice(r.id, e.target.device_id.value); }} className="flex items-center gap-1.5">
                              <input type="text" name="device_id" defaultValue={r.device_id || `KAMAR-${r.number}`} className="p-1.5 text-xs border rounded-lg bg-slate-50 font-mono w-28 sm:w-36" />
                              <button type="submit" className="bg-slate-800 text-white px-2 py-1.5 rounded-lg text-[11px] font-bold">Simpan</button>
                            </form>
                          </td>
                          <td className="p-3 text-center">
                            <button onClick={() => handleToggleRoomFingerprint(r.id, r.fingerprint_status)} className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.fingerprint_status ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                              {r.fingerprint_status ? 'ONLINE' : 'OFFLINE'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODAL PENGELUARAN */}
        {expenseModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <form onSubmit={handleSaveExpense} className="bg-white p-5 sm:p-6 rounded-2xl w-full max-w-sm shadow-2xl border">
              <h3 className="font-black text-slate-800 text-base mb-3">Catat Pengeluaran Baru</h3>
              <div className="space-y-3 mb-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Keperluan / Keterangan</label>
                  <input type="text" name="title" placeholder="Token Listrik Lt 2" className="w-full p-2.5 border rounded-xl bg-slate-50" required />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nominal (Rp)</label>
                  <input type="number" name="nominal" placeholder="250000" className="w-full p-2.5 border rounded-xl bg-slate-50 font-mono font-bold text-rose-600" required />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kategori</label>
                  <select name="category" className="w-full p-2.5 border rounded-xl bg-slate-50">
                    <option value="Listrik & Air">Listrik & Air</option>
                    <option value="Internet / WiFi">Internet / WiFi</option>
                    <option value="Kebersihan">Kebersihan</option>
                    <option value="Perbaikan / Maintenance">Perbaikan / Maintenance</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal</label>
                  <input type="date" name="expense_date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full p-2.5 border rounded-xl bg-slate-50" required />
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setExpenseModal(false)} className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs cursor-pointer">Batal</button>
                <button type="submit" disabled={isLoading} className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl font-bold text-xs shadow-md cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL KAMAR */}
        {roomModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <form onSubmit={handleSaveRoom} className="bg-white p-5 sm:p-6 rounded-2xl w-full max-w-sm shadow-2xl border">
              <h3 className="font-bold text-base mb-3">{roomModal.type === 'add' ? 'Tambah Kamar' : 'Edit Kamar'}</h3>
              <div className="space-y-3 mb-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nomor Kamar</label>
                  <input type="text" name="number" defaultValue={roomModal.data.number} placeholder="201" className="w-full p-2.5 border rounded-xl bg-slate-50" required />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tipe Kamar</label>
                  <input type="text" name="name" defaultValue={roomModal.data.name} placeholder="Standard AC" className="w-full p-2.5 border rounded-xl bg-slate-50" required />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Harga Sewa / Bulan (Rp)</label>
                  <input type="number" name="price" defaultValue={roomModal.data.price} placeholder="750000" className="w-full p-2.5 border rounded-xl bg-slate-50 font-bold text-blue-600" required />
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setRoomModal(null)} className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs cursor-pointer">Batal</button>
                <button type="submit" disabled={isLoading} className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-xs shadow-md cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL TAGIHAN */}
        {billModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <form onSubmit={handleEditBill} className="bg-white p-5 rounded-2xl w-full max-w-sm">
              <h3 className="font-bold text-base mb-2">Edit Nominal Tagihan</h3>
              <input type="number" name="nominal" defaultValue={billModal.nominal} className="w-full p-3 border rounded-xl mb-4 text-lg font-bold text-red-600 font-mono" required />
              <div className="flex gap-2">
                <button type="button" onClick={() => setBillModal(null)} className="flex-1 py-2.5 bg-slate-100 rounded-xl font-bold text-xs cursor-pointer">Batal</button>
                <button type="submit" className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-xs shadow-md cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL KOREKSI METODE PEMBAYARAN */}
        {changeMethodModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-white p-6 rounded-2xl w-full max-w-sm shadow-2xl border text-center">
              <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-xs">
                <CreditCard size={24} />
              </div>
              <h3 className="font-black text-slate-800 text-base mb-1">Koreksi Metode Pembayaran</h3>
              <p className="text-xs text-slate-500 mb-2">
                Invoice: <span className="font-mono font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{changeMethodModal.ref_id}</span>
              </p>

              <div className="grid grid-cols-2 gap-2 mb-4 text-xs font-bold">
                {[
                  { label: 'QRIS DANA', badge: 'bg-sky-50 text-sky-700 border-sky-300' },
                  { label: 'QRIS GoPay', badge: 'bg-emerald-50 text-emerald-700 border-emerald-300' },
                  { label: 'QRIS BCA', badge: 'bg-blue-50 text-blue-700 border-blue-300' },
                  { label: 'QRIS ShopeePay', badge: 'bg-orange-50 text-orange-700 border-orange-300' },
                  { label: 'QRIS OVO', badge: 'bg-purple-50 text-purple-700 border-purple-300' },
                  { label: 'QRIS Mandiri', badge: 'bg-indigo-50 text-indigo-700 border-indigo-300' },
                  { label: 'QRIS BRI', badge: 'bg-cyan-50 text-cyan-700 border-cyan-300' },
                  { label: 'Tunai / Manual', badge: 'bg-amber-50 text-amber-700 border-amber-300' }
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleChangePaymentMethod(changeMethodModal.id, item.label)}
                    disabled={isLoading}
                    className={`p-3 rounded-xl border font-bold transition flex items-center justify-center ${item.badge} hover:shadow-xs cursor-pointer`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setChangeMethodModal(null)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}

        {/* MODAL ADMIN: TAMBAH / EDIT AKUN PENGGUNA */}
        {adminUserModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <form onSubmit={handleSaveAdminUser} className="bg-white p-5 sm:p-6 rounded-2xl w-full max-w-md shadow-2xl border">
              <div className="flex items-center space-x-3 mb-4 border-b pb-3">
                <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl">
                  {adminUserModal.type === 'add' ? <UserPlus size={22} /> : <Edit size={22} />}
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-base">
                    {adminUserModal.type === 'add' ? 'Tambah Akun Penghuni Baru' : 'Edit Akun Pengguna'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {adminUserModal.type === 'add' ? 'Daftarkan akun dan tetapkan kamar langsung' : `Mengedit data akun @${adminUserModal.data?.username}`}
                  </p>
                </div>
              </div>

              <div className="space-y-3 mb-5 max-h-[65vh] overflow-y-auto pr-1 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    name="name"
                    defaultValue={adminUserModal.data?.name || ''}
                    placeholder="Contoh: Rian Pratama"
                    className="w-full p-2.5 border rounded-xl bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Username</label>
                    <input
                      type="text"
                      name="username"
                      defaultValue={adminUserModal.data?.username || ''}
                      placeholder="username"
                      className="w-full p-2.5 border rounded-xl bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nomor WhatsApp</label>
                    <input
                      type="tel"
                      name="phone"
                      defaultValue={adminUserModal.data?.phone || ''}
                      placeholder="08123456789"
                      className="w-full p-2.5 border rounded-xl bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Aktif</label>
                  <input
                    type="email"
                    name="email"
                    defaultValue={adminUserModal.data?.email || ''}
                    placeholder="nama@email.com"
                    className="w-full p-2.5 border rounded-xl bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Alamat Asal / KTP</label>
                  <textarea
                    name="address"
                    defaultValue={adminUserModal.data?.address || ''}
                    rows={2}
                    placeholder="Alamat asal lengkap"
                    className="w-full p-2 border rounded-xl bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500 resize-none font-medium"
                  ></textarea>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tetapkan Kamar Hunian</label>
                  <select
                    name="room_id"
                    defaultValue={adminUserModal.data?.room_id || ''}
                    className="w-full p-2.5 border rounded-xl bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500 font-semibold cursor-pointer"
                  >
                    <option value="">-- Belum Ada Kamar (Pilih Sendiri Nanti) --</option>
                    {safeRooms.map(r => {
                      const isOccupiedByOther = r.status === 'occupied' && r.id !== adminUserModal.data?.room_id;
                      return (
                        <option key={r.id} value={r.id} disabled={isOccupiedByOther}>
                          Kamar {r.number} — {r.name} {isOccupiedByOther ? '(Sudah Terisi)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {adminUserModal.type === 'add' ? 'Password Akun' : 'Ganti Password (Opsional)'}
                  </label>
                  {adminUserModal.type === 'edit' && (
                    <div className="mb-1.5 px-2.5 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-[11px] text-slate-600 flex items-center justify-between">
                      <span>Password saat ini:</span>
                      <strong className="font-mono text-slate-800">{adminUserModal.data?.password || '-'}</strong>
                    </div>
                  )}
                  <input
                    type="password"
                    name="password"
                    placeholder={adminUserModal.type === 'add' ? 'Default: user123' : 'Kosongkan jika tidak ingin diubah'}
                    className="w-full p-2.5 border rounded-xl bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdminUserModal(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs cursor-pointer transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-md transition cursor-pointer"
                >
                  {adminUserModal.type === 'add' ? 'Buat Akun' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL KONFIRMASI HAPUS AKUN PENGGUNA */}
        {deleteUserModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-white p-6 rounded-2xl w-full max-w-sm shadow-2xl border text-center">
              <div className="w-14 h-14 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Trash2 size={28} />
              </div>
              <h3 className="font-black text-slate-800 text-base mb-1">Hapus Pengguna?</h3>
              <p className="text-xs text-slate-600 mb-2">
                Anda akan menghapus akun <strong>{deleteUserModal.name}</strong> (@{deleteUserModal.username}).
              </p>
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-700 text-left mb-4 space-y-1">
                <p>• Kamar yang ditempati akan otomatis menjadi <strong>Kosong</strong> kembali.</p>
                <p>• Hak akses sidik jari pintu kamar akan otomatis dicabut.</p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteUserModal(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteUser}
                  disabled={isLoading}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-md transition cursor-pointer"
                >
                  Ya, Hapus Akun
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL VERIFIKASI DOKUMEN IDENTITAS PENGHUNI (FOTO WAJAH, KTP, KK) */}
        {docViewModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-white p-5 sm:p-6 rounded-2xl w-full max-w-3xl shadow-2xl border max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center border-b pb-3 mb-4">
                <div>
                  <h3 className="font-black text-slate-800 text-base sm:text-lg flex items-center">
                    <FileCheck className="mr-2 text-blue-600" size={22} /> Dokumen Identitas: {docViewModal.user?.name}
                  </h3>
                  <p className="text-xs text-slate-500">Klik gambar untuk memperbesar Foto Wajah, Foto e-KTP, atau Foto Kartu Keluarga</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDocViewModal(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
                {[
                  { key: 'photo_face' as const, label: '1. Foto Wajah (Selfie)' },
                  { key: 'photo_ktp' as const, label: '2. Foto e-KTP' },
                  { key: 'photo_kk' as const, label: '3. Foto Kartu Keluarga (KK)' }
                ].map(item => {
                  const imgSrc = docViewModal[item.key];
                  const isSavingThis = savingDocField === item.key;
                  return (
                    <div key={item.key} className="border border-slate-200 rounded-xl p-3 bg-slate-50 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-700">{item.label}</span>
                          {isSavingThis ? (
                            <span className="text-[10px] font-bold text-blue-600 animate-pulse">Menyimpan...</span>
                          ) : imgSrc ? (
                            <span className="text-[10px] font-bold text-emerald-600">✓ Tersimpan</span>
                          ) : null}
                        </div>
                        <div
                          onClick={() => imgSrc && setZoomedDoc({ src: imgSrc, label: `${item.label} — ${docViewModal.user?.name || ''}` })}
                          className={`h-44 bg-white rounded-lg border border-dashed border-slate-300 flex items-center justify-center overflow-hidden mb-2 relative group ${imgSrc ? 'cursor-zoom-in' : ''}`}
                          title={imgSrc ? 'Klik untuk memperbesar gambar' : ''}
                        >
                          {imgSrc ? (
                            <>
                              <img src={imgSrc} alt={item.label} className="w-full h-full object-contain" />
                              <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/30 transition flex items-center justify-center">
                                <span className="opacity-0 group-hover:opacity-100 transition bg-slate-900/80 text-white text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                                  <ZoomIn size={12} /> Perbesar
                                </span>
                              </div>
                            </>
                          ) : (
                            <div className="text-center text-slate-400 p-3">
                              <ImageIcon size={28} className="mx-auto mb-1 opacity-50" />
                              <span className="text-[11px] block">Belum diunggah</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {imgSrc && (
                          <button
                            type="button"
                            onClick={() => setZoomedDoc({ src: imgSrc, label: `${item.label} — ${docViewModal.user?.name || ''}` })}
                            className="p-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg cursor-pointer"
                            title="Perbesar Gambar"
                          >
                            <ZoomIn size={14} />
                          </button>
                        )}
                        <label className="flex-1 py-1.5 px-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-[11px] font-bold text-center cursor-pointer">
                          {isSavingThis ? 'Mengunggah...' : 'Ganti / Upload'}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={isSavingThis}
                            className="hidden"
                            onChange={(e) => handleSelectDocumentFile(item.key, e.target.files?.[0], true)}
                          />
                        </label>
                        {imgSrc && (
                          <a
                            href={imgSrc}
                            download={`${docViewModal.user?.username || 'user'}_${item.key}.jpg`}
                            className="p-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg"
                            title="Unduh Gambar"
                          >
                            <Download size={14} />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDocViewModal(null)}
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-bold text-xs cursor-pointer"
                >
                  Selesai & Tutup
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL PERBESAR GAMBAR DOKUMEN (LIGHTBOX ZOOM) */}
        {zoomedDoc && (
          <div
            onClick={() => setZoomedDoc(null)}
            className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 z-[60]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-700"
            >
              <div className="px-4 py-3 bg-slate-900 text-white flex justify-between items-center">
                <span className="font-bold text-xs sm:text-sm truncate pr-4">{zoomedDoc.label}</span>
                <div className="flex items-center gap-2">
                  <a
                    href={zoomedDoc.src}
                    download="dokumen_penghuni.jpg"
                    className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Download size={13} /> Unduh
                  </a>
                  <button
                    type="button"
                    onClick={() => setZoomedDoc(null)}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div className="p-4 bg-slate-100 flex items-center justify-center overflow-auto flex-1">
                <img
                  src={zoomedDoc.src}
                  alt={zoomedDoc.label}
                  className="max-w-full max-h-[78vh] object-contain rounded-lg shadow-md"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const renderResident = () => {
    const availableRooms = sortedRooms.filter(r => r.status === 'available');
    const availRoomsLt2 = availableRooms.filter(r => getRoomFloor(r) === 2);
    const availRoomsLt3 = availableRooms.filter(r => getRoomFloor(r) === 3);
    const displayedAvailRooms = residentFloorFilter === 'lt2' 
      ? availRoomsLt2 
      : residentFloorFilter === 'lt3' 
        ? availRoomsLt3 
        : availableRooms;

    const myBills = safeBills.filter(b => b.user_id === currentUser?.id);
    const pendingBill = myBills.find(b => b.status === 'pending');
    const historyBills = myBills.filter(b => b.status === 'lunas'); 
    const isActive = Boolean(currentUser?.is_fingerprint_active);

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col pb-12 sm:pb-6">
        <nav className="bg-white shadow-sm border-b px-3.5 sm:px-6 py-3 sm:py-4 flex justify-between items-center sticky top-0 z-20">
          <div className="font-black text-lg sm:text-xl flex items-center">
            <Fingerprint className="mr-2 text-blue-600" size={24} /> SmartKos
          </div>
          <div className="flex items-center space-x-3">
            <span className="text-xs text-slate-500 font-medium hidden sm:inline">
              Halo, <strong className="text-slate-800">{currentUser?.name}</strong>
            </span>
            <button 
              onClick={logout} 
              className="text-red-600 font-bold flex items-center hover:bg-red-50 px-2.5 py-1.5 rounded-xl transition cursor-pointer text-xs"
            >
              <LogOut size={15} className="mr-1"/> Keluar
            </button>
          </div>
        </nav>

        {/* Tab Navigasi Penghuni */}
        <div className="bg-white border-b px-2 sm:px-6 flex space-x-1 sm:space-x-6 justify-around sm:justify-center text-xs sm:text-sm font-bold shadow-xs overflow-x-auto">
           <button onClick={() => setView('resident_dashboard')} className={`py-3.5 px-2.5 sm:px-4 border-b-2 sm:border-b-4 transition cursor-pointer whitespace-nowrap ${view === 'resident_dashboard' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>Beranda</button>
           <button onClick={() => setView('resident_fingerprint')} className={`py-3.5 px-2.5 sm:px-4 border-b-2 sm:border-b-4 transition cursor-pointer whitespace-nowrap ${view === 'resident_fingerprint' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>Sidik Jari</button>
           <button onClick={() => setView('resident_history')} className={`py-3.5 px-2.5 sm:px-4 border-b-2 sm:border-b-4 transition cursor-pointer whitespace-nowrap ${view === 'resident_history' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>Riwayat</button>
           <button onClick={() => setView('resident_rules')} className={`py-3.5 px-2.5 sm:px-4 border-b-2 sm:border-b-4 transition cursor-pointer whitespace-nowrap ${view === 'resident_rules' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>Peraturan Kos</button>
           <button onClick={() => setView('resident_profile')} className={`py-3.5 px-2.5 sm:px-4 border-b-2 sm:border-b-4 transition cursor-pointer whitespace-nowrap ${view === 'resident_profile' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>Profil Saya</button>
        </div>

        <div className="max-w-4xl mx-auto p-3.5 sm:p-6 w-full flex-1 space-y-4 sm:space-y-6">
          {/* Banner Pengingat Kelengkapan Dokumen (Wajah, KTP, KK) & Peraturan Kos */}
          {(!currentUser?.has_face || !currentUser?.has_ktp || !currentUser?.has_kk || !currentUser?.agreed_rules) && (
            <div className="bg-amber-50 border border-amber-200 p-3.5 sm:p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs">
              <div className="flex items-start space-x-2.5">
                <AlertCircle className="text-amber-600 flex-shrink-0 mt-0.5" size={18} />
                <div>
                  <span className="font-bold text-amber-900 block">Lengkapi Persyaratan Administrasi Penghuni:</span>
                  <span className="text-amber-700">
                    {(!currentUser?.has_face || !currentUser?.has_ktp || !currentUser?.has_kk) && 'Unggah Foto Wajah, KTP & KK di menu Profil Saya. '}
                    {!currentUser?.agreed_rules && 'Baca & setujui Peraturan Kos.'}
                  </span>
                </div>
              </div>
              <div className="flex gap-2 w-full sm:w-auto">
                {(!currentUser?.has_face || !currentUser?.has_ktp || !currentUser?.has_kk) && (
                  <button
                    type="button"
                    onClick={() => setView('resident_profile')}
                    className="flex-1 sm:flex-none px-3 py-1.5 bg-amber-600 text-white rounded-xl font-bold text-[11px] cursor-pointer"
                  >
                    Upload Dokumen
                  </button>
                )}
                {!currentUser?.agreed_rules && (
                  <button
                    type="button"
                    onClick={() => setView('resident_rules')}
                    className="flex-1 sm:flex-none px-3 py-1.5 bg-slate-800 text-white rounded-xl font-bold text-[11px] cursor-pointer"
                  >
                    Baca Peraturan
                  </button>
                )}
              </div>
            </div>
          )}

          {view === 'resident_dashboard' && (
             !currentUser?.room_id ? (
               <div className="bg-white p-4 sm:p-8 rounded-2xl shadow-sm border border-slate-200 space-y-5">
                 <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-100 pb-3">
                   <div>
                     <h3 className="text-lg sm:text-xl font-black text-slate-800 flex items-center">
                       <DoorOpen className="mr-2 text-blue-600" size={22} /> Pilih Kamar Kos Anda
                     </h3>
                     <p className="text-xs text-slate-500 mt-0.5">
                       Selamat datang, <strong>{currentUser?.name}</strong>! Tentukan kamar idaman Anda.
                     </p>
                   </div>
                   <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                     {availableRooms.length} Kamar Kosong
                   </span>
                 </div>

                 {/* PILIHAN CEPAT DROPDOWN */}
                 <div className="bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200">
                   <label className="block text-[11px] font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                     Pilihan Cepat (Dropdown)
                   </label>
                   <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                     <select 
                       value={selectedRoomId || ''} 
                       onChange={(e) => setSelectedRoomId(Number(e.target.value) || null)}
                       className="flex-1 p-2.5 sm:p-3 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-800 cursor-pointer"
                     >
                       <option value="">-- Pilih Kamar Dari Daftar --</option>
                       {availableRooms.map(r => (
                         <option key={r.id} value={r.id}>
                           Kamar {r.number} — {r.name} (Rp {Number(r.price).toLocaleString('id-ID')}/bln)
                         </option>
                       ))}
                     </select>
                     <button
                       type="button"
                       onClick={() => {
                         if (!selectedRoomId) {
                           showToast('Pilih salah satu kamar terlebih dahulu', 'error');
                           return;
                         }
                         handleChooseRoom(selectedRoomId);
                       }}
                       disabled={isChoosingRoom || !selectedRoomId}
                       className="py-3 px-5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-40 cursor-pointer text-center"
                     >
                       {isChoosingRoom ? 'Memproses...' : 'Pilih Kamar Ini'}
                     </button>
                   </div>
                 </div>

                 {/* DENAH GRID MINI KAMAR */}
                 <div className="space-y-2.5">
                   <div className="flex justify-between items-center gap-2">
                     <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                       Atau Ketuk Denah Kamar:
                     </span>
                     <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
                       <button 
                         onClick={() => setResidentFloorFilter('all')}
                         className={`px-2.5 py-1 rounded-lg text-xs transition cursor-pointer ${residentFloorFilter === 'all' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'}`}
                       >
                         Semua
                       </button>
                       <button 
                         onClick={() => setResidentFloorFilter('lt2')}
                         className={`px-2.5 py-1 rounded-lg text-xs transition cursor-pointer ${residentFloorFilter === 'lt2' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'}`}
                       >
                         Lt 2
                       </button>
                       <button 
                         onClick={() => setResidentFloorFilter('lt3')}
                         className={`px-2.5 py-1 rounded-lg text-xs transition cursor-pointer ${residentFloorFilter === 'lt3' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'}`}
                       >
                         Lt 3
                       </button>
                     </div>
                   </div>

                   <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                     {displayedAvailRooms.map(room => {
                       const isSelected = selectedRoomId === room.id;
                       const floor = getRoomFloor(room) === 3 ? 'Lt 3' : 'Lt 2';
                       return (
                         <button
                           key={room.id}
                           type="button"
                           onClick={() => setSelectedRoomId(room.id)}
                           className={`p-2.5 rounded-xl border text-center transition cursor-pointer flex flex-col justify-between ${
                             isSelected
                               ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-300'
                               : 'bg-white hover:bg-blue-50 text-slate-800 border-slate-200'
                           }`}
                         >
                           <span className={`text-[9px] font-bold uppercase ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                             {floor}
                           </span>
                           <span className="font-black text-base my-0.5">{room.number}</span>
                           <span className={`text-[10px] font-semibold truncate ${isSelected ? 'text-blue-100' : 'text-blue-600'}`}>
                             Rp {Math.round((Number(room.price) || 0) / 1000)}rb
                           </span>
                         </button>
                       );
                     })}
                   </div>
                 </div>
               </div>
             ) : (
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                 <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col">
                   <h3 className="text-base sm:text-lg font-bold mb-4 flex items-center border-b pb-3">
                     <CreditCard className="mr-2 text-blue-600" size={20}/> Tagihan Sewa Kamar
                   </h3>
                   {pendingBill ? (
                     <div className="text-center pt-2 flex-1 flex flex-col justify-center">
                       <div>
                         {isActive ? (
                           <span className="text-blue-700 font-bold bg-blue-50 border border-blue-200 px-3 py-1 rounded-full text-xs mb-2 inline-block">
                             Tagihan Bulan Depan ({pendingBill.month})
                           </span>
                         ) : (
                           <span className="text-red-600 font-bold bg-red-100 px-3 py-1 rounded-full text-xs mb-2 inline-block">
                             Belum Lunas
                           </span>
                         )}
                         <h2 className="text-3xl sm:text-4xl font-black text-slate-800 my-3">
                           Rp {Number(pendingBill.nominal).toLocaleString('id-ID')}
                         </h2>
                         <p className="text-xs text-slate-500 mb-1 font-mono">
                           Invoice: <strong>{pendingBill.ref_id}</strong>
                         </p>
                         <p className="text-xs text-slate-500 mb-5">
                           Jatuh Tempo: <strong>{formatDueDate(pendingBill.due_date)}</strong>
                         </p>
                         <button 
                           onClick={() => handlePayQRIS(pendingBill)} 
                           className="w-full bg-slate-900 text-white py-3.5 rounded-xl font-bold hover:bg-blue-600 transition shadow-lg text-sm cursor-pointer"
                         >
                           {isActive ? 'Bayar Lebih Awal (QRIS)' : 'Bayar Sekarang (QRIS)'}
                         </button>
                       </div>
                     </div>
                   ) : (
                     <div className="text-center pt-6 flex-1 flex flex-col justify-center">
                       <CheckCircle size={52} className="text-green-500 mx-auto mb-3" />
                       <span className="text-green-700 font-black text-lg block">Semua Tagihan Lunas</span>
                       <p className="text-slate-500 mt-1 text-xs">Terima kasih telah membayar tepat waktu.</p>
                     </div>
                   )}
                 </div>

                 <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col">
                   <h3 className="text-base sm:text-lg font-bold mb-4 flex items-center border-b pb-3">
                     <DoorOpen className="mr-2 text-blue-600" size={20}/> Status Kamar Anda
                   </h3>
                   <div className="pt-2 text-center flex-1 flex flex-col justify-center">
                     {isActive ? (
                       <div className="p-5 bg-emerald-50 text-emerald-800 rounded-2xl border border-emerald-200">
                         <CheckCircle size={44} className="mx-auto mb-2.5 text-emerald-500"/>
                         <div className="font-black text-base">KAMAR AKTIF</div>
                         <p className="text-xs mt-1.5">
                           Masa aktif kamar s/d:<br/>
                           <strong className="text-sm">{formatDateSafe(currentUser?.active_until)}</strong>
                         </p>
                       </div>
                     ) : (
                       <div className="p-5 bg-rose-50 text-rose-800 rounded-2xl border border-rose-200">
                         <XCircle size={44} className="mx-auto mb-2.5 text-rose-500"/>
                         <div className="font-black text-base">AKSES TERKUNCI</div>
                         <p className="text-xs mt-1.5">
                           Selesaikan pembayaran QRIS terlebih dahulu agar kamar dan sidik jari kembali aktif.
                         </p>
                       </div>
                     )}
                   </div>
                 </div>
               </div>
             )
          )}

          {view === 'resident_fingerprint' && (
             <div className="bg-white p-5 sm:p-8 rounded-2xl shadow-sm border border-slate-200 text-center max-w-2xl mx-auto">
                <h3 className="text-lg sm:text-xl font-black mb-5 flex items-center justify-center border-b pb-3">
                  <Fingerprint className="mr-2 text-blue-600" size={26}/> Akses Sidik Jari Kamar
                </h3>
                {!isActive ? (
                    <div className="p-5 bg-rose-50 text-rose-700 rounded-2xl border border-rose-200">
                      <XCircle className="mx-auto mb-2 text-rose-500" size={38}/>
                      <p className="font-bold text-sm">Akses Kamar Terkunci</p>
                      <p className="text-xs mt-1.5">Tagihan sewa kamar Anda belum lunas. Selesaikan pembayaran di menu Beranda agar akses sidik jari otomatis aktif.</p>
                    </div>
                ) : currentUser?.fingerprint_id ? (
                    <div className="p-4">
                       <CheckCircle size={52} className="text-emerald-500 mx-auto mb-3" />
                       <h4 className="font-bold text-lg sm:text-xl text-slate-800">Sidik Jari Aktif & Siap Digunakan!</h4>
                       <p className="text-xs mt-3 text-emerald-700 bg-emerald-50 p-3 rounded-xl border border-emerald-200 font-medium">
                         Pintu kamar Anda sudah bisa dibuka kapan saja dengan menempelkan jari Anda ke sensor di pintu. (Slot #{currentUser.fingerprint_id})
                       </p>
                       
                       <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5 justify-center">
                          <button
                            onClick={handleStartEnrollment}
                            disabled={isLoading}
                            className="flex items-center justify-center px-5 py-2.5 bg-blue-600 text-white hover:bg-blue-700 rounded-xl font-bold text-xs shadow-md transition cursor-pointer"
                          >
                            <RefreshCcw size={15} className="mr-2" /> Rekam Ulang Jari di Pintu
                          </button>
                          <button
                            onClick={handleResetResidentFp}
                            disabled={isLoading}
                            className="flex items-center justify-center px-5 py-2.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl font-bold text-xs transition border border-rose-200 cursor-pointer"
                          >
                            <Trash2 size={15} className="mr-2" /> Hapus Akses Jari
                          </button>
                       </div>
                    </div>
                ) : (
                    <div className="p-4 flex flex-col items-center">
                       <Fingerprint size={72} className={`mb-4 ${isScanningFP ? 'text-blue-500 animate-bounce' : 'text-slate-300'}`} />
                       {isScanningFP ? (
                           <div className="w-full max-w-md space-y-4">
                             <div className="bg-gradient-to-b from-blue-50 to-indigo-50 border-2 border-blue-300 p-4 rounded-2xl shadow-sm text-left">
                               <div className="flex justify-between items-center mb-3">
                                 <span className="font-black text-xs text-blue-900 tracking-wide flex items-center">
                                   <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping mr-2"></span>
                                   ALAT SIAGA MEREKAM
                                 </span>
                                 <span className="px-3 py-0.5 bg-blue-600 text-white font-mono font-bold text-xs rounded-full">
                                   {enrollCountdown}s
                                 </span>
                               </div>

                               <div className="space-y-2 text-xs text-slate-700 font-medium bg-white/80 p-3 rounded-xl border border-blue-100">
                                 <p><strong className="text-blue-600">1.</strong> <strong>Tempelkan jari</strong> ke sensor pintu.</p>
                                 <p><strong className="text-blue-600">2.</strong> <strong>Angkat jari</strong> Anda dari sensor.</p>
                                 <p><strong className="text-blue-600">3.</strong> <strong>Tempelkan lagi jari yang sama</strong> sampai pintu terbuka!</p>
                               </div>
                             </div>

                             <button
                               onClick={handleCancelEnrollment}
                               className="text-xs text-rose-500 hover:text-rose-700 font-bold block mx-auto underline pt-1 cursor-pointer"
                             >
                               Batalkan Perekaman
                             </button>
                           </div>
                       ) : (
                           <div className="w-full max-w-md space-y-3">
                             <p className="text-slate-600 text-xs font-medium">Pilih cara termudah untuk mengaktifkan sidik jari kamar Anda:</p>
                             <button 
                               onClick={handleStartEnrollment} 
                               disabled={isLoading} 
                               className="w-full bg-blue-600 text-white px-5 py-3 rounded-xl font-bold shadow-md hover:bg-blue-700 transition flex items-center justify-center text-xs sm:text-sm cursor-pointer"
                             >
                               <Fingerprint size={17} className="mr-2" /> Mulai Rekam Jari di Pintu Sekarang
                             </button>
                             <button 
                               onClick={async () => {
                                 try {
                                   setIsLoading(true);
                                   await axios.put('/api/users', {
                                     userId: currentUser?.id,
                                     fingerprint_id: String(currentUser?.id),
                                     is_fingerprint_active: true
                                   });
                                   setCurrentUser({ ...currentUser, fingerprint_id: String(currentUser?.id), is_fingerprint_active: true });
                                   showToast('Sidik jari Anda berhasil diaktifkan seketika!', 'success');
                                   fetchDashboardData();
                                 } catch (e) {
                                   showToast('Gagal mengaktifkan', 'error');
                                 } finally {
                                   setIsLoading(false);
                                 }
                               }}
                               disabled={isLoading} 
                               className="w-full bg-slate-100 text-slate-700 px-5 py-3 rounded-xl font-bold hover:bg-slate-200 transition text-xs sm:text-sm flex items-center justify-center border border-slate-200 cursor-pointer"
                             >
                               <CheckCircle size={15} className="mr-2 text-emerald-600" /> Langsung Aktifkan (Sudah Rekam di Alat)
                             </button>
                           </div>
                       )}
                    </div>
                )}
             </div>
          )}

          {view === 'resident_history' && (
             <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 overflow-x-auto">
               <h3 className="text-base sm:text-lg font-bold mb-4 flex items-center border-b pb-3">
                 <History className="mr-2 text-blue-600" size={20}/> Riwayat Pembayaran Anda
               </h3>
               {historyBills.length > 0 ? (
                 <div className="overflow-x-auto rounded-xl border border-slate-200">
                   <table className="w-full text-left text-xs whitespace-nowrap">
                     <thead className="bg-slate-50 text-slate-600 font-bold border-b">
                       <tr>
                         <th className="p-3.5">Periode</th>
                         <th className="p-3.5">Invoice</th>
                         <th className="p-3.5">Metode</th>
                         <th className="p-3.5">Nominal</th>
                         <th className="p-3.5">Status</th>
                       </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                       {historyBills.map(b => (
                         <tr key={b.id} className="hover:bg-slate-50">
                           <td className="p-3.5 font-semibold text-slate-700">{b.month}</td>
                           <td className="p-3.5 font-mono text-slate-500">{b.ref_id}</td>
                           <td className="p-3.5">{renderPaymentBadge(b.payment_method)}</td>
                           <td className="p-3.5 font-black text-slate-800">Rp {Number(b.nominal).toLocaleString('id-ID')}</td>
                           <td className="p-3.5">
                             <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full font-bold text-[11px]">
                               LUNAS
                             </span>
                           </td>
                         </tr>
                       ))}
                     </tbody>
                   </table>
                 </div>
               ) : (
                 <div className="text-center py-10 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs">
                   Belum ada riwayat pembayaran yang tercatat.
                 </div>
               )}
             </div>
          )}

          {/* TAB PERATURAN KOS (CARD MOBILE-FRIENDLY) */}
          {view === 'resident_rules' && (
            <div className="space-y-4">
              <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-800 flex items-center">
                    <Scale className="mr-2.5 text-blue-600" size={22} /> Peraturan & Undang-Undang Kos
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Harap dibaca dan dipatuhi oleh seluruh penghuni demi kenyamanan bersama
                  </p>
                </div>
                {currentUser?.agreed_rules && (
                  <span className="px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center">
                    <CheckCircle size={14} className="mr-1.5" /> Telah Disetujui
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3.5">
                {parseKosRulesToCards(kosRulesText).map((card, cIdx) => (
                  <div
                    key={cIdx}
                    className="bg-white p-4 sm:p-5 rounded-2xl shadow-xs border border-slate-200 space-y-3"
                  >
                    <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100">
                      <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black bg-blue-600 text-white tracking-wider uppercase flex-shrink-0">
                        {card.badge}
                      </span>
                      <h4 className="font-black text-slate-800 text-xs sm:text-sm leading-snug">
                        {card.title}
                      </h4>
                    </div>
                    <ul className="space-y-2.5">
                      {card.points.map((pt, pIdx) => (
                        <li key={pIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                          <span className="w-5 h-5 rounded-full bg-blue-50 text-blue-700 font-bold text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5 border border-blue-100">
                            {pIdx + 1}
                          </span>
                          <span className="flex-1">{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {currentUser?.agreed_rules ? (
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl text-center text-emerald-800 text-xs sm:text-sm font-bold flex items-center justify-center gap-2">
                  <CheckCircle size={18} className="text-emerald-600" />
                  <span>
                    Anda telah menyetujui Peraturan Kos ini
                    {currentUser.agreed_rules_at ? ` pada ${new Date(currentUser.agreed_rules_at).toLocaleString('id-ID')}` : ''}.
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleAgreeKosRules}
                  disabled={isAgreeingRules}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-2xl font-bold text-xs sm:text-sm shadow-lg shadow-blue-600/20 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle size={18} />
                  <span>{isAgreeingRules ? 'Menyimpan Persetujuan...' : 'Saya Telah Membaca & Menyetujui Peraturan Kos'}</span>
                </button>
              )}
            </div>
          )}

          {/* TAB PROFIL SAYA & UPLOAD DOKUMEN (FOTO WAJAH, KTP, KK) */}
          {view === 'resident_profile' && (
            <div className="space-y-5">
              {/* Upload Dokumen Identitas Auto-Save */}
              <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <div className="border-b pb-3">
                  <h3 className="text-base sm:text-lg font-black text-slate-800 flex items-center">
                    <Camera className="mr-2 text-blue-600" size={20} /> Dokumen Identitas Penghuni
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Unggah Foto Wajah, Foto e-KTP, dan Foto Kartu Keluarga (otomatis tersimpan begitu dipilih)
                  </p>
                </div>

                {isLoadingDocs ? (
                  <div className="py-8 text-center text-xs text-slate-500">Memuat dokumen tersimpan...</div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                      { key: 'photo_face' as const, label: '1. Foto Wajah (Selfie)' },
                      { key: 'photo_ktp' as const, label: '2. Foto e-KTP' },
                      { key: 'photo_kk' as const, label: '3. Foto Kartu Keluarga (KK)' }
                    ].map(item => {
                      const imgSrc = residentDocs[item.key];
                      const isSavingThis = savingDocField === item.key;
                      return (
                        <div key={item.key} className="border border-slate-200 rounded-2xl p-3 bg-slate-50 flex flex-col justify-between space-y-2.5">
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-bold text-slate-700">{item.label}</span>
                              {isSavingThis ? (
                                <span className="text-[10px] font-bold text-blue-600 animate-pulse">Menyimpan...</span>
                              ) : imgSrc ? (
                                <span className="text-[10px] font-bold text-emerald-600">✓ Tersimpan</span>
                              ) : (
                                <span className="text-[10px] font-semibold text-amber-600">Wajib</span>
                              )}
                            </div>
                            <div className="h-40 bg-white rounded-xl border border-dashed border-slate-300 flex items-center justify-center overflow-hidden">
                              {imgSrc ? (
                                <img src={imgSrc} alt={item.label} className="w-full h-full object-contain" />
                              ) : (
                                <div className="text-center text-slate-400 p-3">
                                  <Upload size={24} className="mx-auto mb-1 opacity-50" />
                                  <span className="text-[11px] block">Belum ada foto</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <label className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold text-center cursor-pointer transition flex items-center justify-center gap-1.5">
                            <Camera size={14} />
                            <span>{isSavingThis ? 'Menyimpan...' : imgSrc ? 'Ganti Foto' : 'Pilih / Ambil Foto'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={isSavingThis}
                              className="hidden"
                              onChange={(e) => handleSelectDocumentFile(item.key, e.target.files?.[0], false)}
                            />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Form Edit Profil */}
              <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-200">
                <h3 className="text-base sm:text-lg font-black text-slate-800 flex items-center border-b pb-3 mb-4">
                  <User className="mr-2 text-blue-600" size={20} /> Informasi Akun & Kontak
                </h3>
                <form onSubmit={handleUpdateProfile} className="space-y-3.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Nama Lengkap</label>
                      <input type="text" name="name" defaultValue={currentUser?.name || ''} className="w-full p-2.5 border rounded-xl bg-slate-50 font-medium" required />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Nomor WhatsApp</label>
                      <input type="tel" name="phone" defaultValue={currentUser?.phone || ''} className="w-full p-2.5 border rounded-xl bg-slate-50 font-medium" required />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Email Aktif</label>
                    <input type="email" name="email" defaultValue={currentUser?.email || ''} className="w-full p-2.5 border rounded-xl bg-slate-50 font-medium" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Alamat Asal (KTP)</label>
                    <textarea name="address" rows={2} defaultValue={currentUser?.address || ''} className="w-full p-2.5 border rounded-xl bg-slate-50 resize-none font-medium"></textarea>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ganti Password (Opsional)</label>
                    <input type="password" name="password" placeholder="Kosongkan jika tidak ingin mengubah password" className="w-full p-2.5 border rounded-xl bg-slate-50 font-medium" />
                  </div>
                  <button type="submit" disabled={isLoading} className="w-full sm:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md transition cursor-pointer">
                    {isLoading ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>

        {/* MODAL PEMBAYARAN QRIS DENGAN HITUNGAN MUNDUR 10 MENIT */}
        {paymentModal && (
          <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-2xl w-full max-w-sm text-center border border-slate-200">
              <h3 className="text-lg font-black text-slate-800 mb-1">Scan QRIS (TokoPay)</h3>
              <p className="text-[11px] text-blue-600 font-mono font-bold bg-blue-50 py-1 px-3 rounded-lg inline-block mb-1.5">
                {paymentModal.ref_id}
              </p>
              <p className="text-base font-black text-slate-800 mb-3">
                Rp {Number(paymentModal.nominal).toLocaleString('id-ID')}
              </p>

              {/* Countdown 10 Menit */}
              <div className={`mb-3 py-1.5 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
                qrisExpired
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : qrisSecondsLeft <= 120
                    ? 'bg-amber-50 text-amber-700 border-amber-200 animate-pulse'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}>
                <Clock size={14} />
                {qrisExpired ? (
                  <span>Waktu Habis — Pembayaran Gagal</span>
                ) : (
                  <span>Sisa Waktu Pembayaran: <strong className="font-mono">{formatCountdownMMSS(qrisSecondsLeft)}</strong></span>
                )}
              </div>

              {qrisExpired ? (
                <div className="bg-rose-50 p-6 rounded-2xl mb-4 border border-rose-200 space-y-2">
                  <XCircle size={48} className="text-rose-500 mx-auto" />
                  <p className="font-black text-rose-700 text-sm">Pembayaran Gagal (Kedaluwarsa)</p>
                  <p className="text-xs text-rose-600 leading-relaxed">
                    Batas waktu pembayaran 10 menit telah terlewati. Silakan tutup dan buat kode QRIS baru untuk melanjutkan pembayaran.
                  </p>
                </div>
              ) : (
                <>
                  <div className="bg-slate-50 p-3 rounded-2xl mb-3 min-h-[240px] flex justify-center items-center border-2 border-dashed border-slate-200">
                    {qrisData ? (
                      <img src={qrisData} alt="QRIS TokoPay" className="w-full max-w-[230px] rounded-xl" />
                    ) : (
                      <div className="text-slate-500 font-bold text-xs flex flex-col items-center">
                        <Activity className="animate-spin mb-2 text-blue-500" size={30}/> Memproses QRIS...
                      </div>
                    )}
                  </div>

                  {qrisPayUrl && (
                    <a
                      href={qrisPayUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full mb-2.5 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition"
                    >
                      <ExternalLink size={14} /> Buka Halaman Bayar TokoPay
                    </a>
                  )}
                  <p className="text-[11px] text-slate-400 mb-3">
                    Dapat dibayar via DANA, GoPay, ShopeePay, BCA, Livin, dll.
                  </p>
                </>
              )}

              <button
                type="button"
                onClick={() => setPaymentModal(null)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}

        {/* MODAL SUKSES REKAM SIDIK JARI */}
        {enrollSuccessModal && (
          <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white p-7 rounded-3xl w-full max-w-sm shadow-2xl border text-center">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle size={38} />
              </div>
              <h3 className="font-black text-slate-800 text-xl mb-2">Perekaman Sukses!</h3>
              <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                Sidik jari Anda berhasil disimpan pada <span className="font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">Slot #{enrollSuccessModal.slot_id}</span>.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEnrollSuccessModal(null);
                  setView('resident_dashboard');
                }}
                className="w-full py-3 bg-emerald-600 text-white rounded-xl font-black text-xs hover:bg-emerald-700 shadow-lg transition cursor-pointer"
              >
                Selesai & Ke Beranda
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="font-sans text-slate-800 bg-slate-100 min-h-screen">
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 1.5cm;
          }
          body {
            background-color: white !important;
            color: black !important;
          }
          .printable-report {
            width: 100% !important;
          }
        }
      `}</style>

      {!currentUser || view === 'login' || view === 'register'
        ? renderAuth()
        : currentUser.role === 'admin' && view.startsWith('admin')
          ? renderAdmin()
          : renderResident()}

      {toast && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-[70] print:hidden">
          <div className={`px-4 py-3 rounded-xl shadow-xl font-bold text-xs sm:text-sm flex items-center ${toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-white'}`}>
            {toast.type === 'error' ? <XCircle size={18} className="mr-2.5 flex-shrink-0" /> : <CheckCircle size={18} className="mr-2.5 text-emerald-400 flex-shrink-0" />}
            <span>{toast.msg}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}