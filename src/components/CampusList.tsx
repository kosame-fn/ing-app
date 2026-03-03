import React, { useState, useEffect } from 'react';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, deleteDoc, doc, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { Campus } from '../types';
import { useNavigate } from 'react-router-dom';
import { Plus, MapPin, Lock, Trash2, Settings, ArrowRight, School } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import CampusPasswordModal from './CampusPasswordModal';

interface CampusListProps {
  isAdmin: boolean;
}

export default function CampusList({ isAdmin }: CampusListProps) {
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Modal state
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    campus: Campus | null;
    type: 'enter' | 'delete';
  }>({
    isOpen: false,
    campus: null,
    type: 'enter'
  });

  useEffect(() => {
    const q = query(collection(db, 'campuses'), orderBy('campusNumber', 'asc'));
    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const campusData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Campus));
        setCampuses(campusData);
      },
      (error) => {
        console.error("Firestore Error:", error);
        if (error.code === 'permission-denied') {
          console.warn("データベースのアクセス権限がありません。Firebaseコンソールでセキュリティルールを設定してください。");
        }
      }
    );
    return () => unsubscribe();
  }, []);

  const handleAddCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setLoading(true);
    try {
      // Get next campus number
      const nextNumber = (campuses.length + 1).toString().padStart(3, '0');
      
      await addDoc(collection(db, 'campuses'), {
        name,
        password,
        campusNumber: nextNumber,
        createdAt: serverTimestamp()
      });
      
      setName('');
      setPassword('');
      setShowAddForm(false);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCampusClick = (campus: Campus) => {
    if (!isAdmin) return;
    setModalConfig({ isOpen: true, campus, type: 'delete' });
  };

  const handleEnterCampusClick = (campus: Campus) => {
    setModalConfig({ isOpen: true, campus, type: 'enter' });
  };

  const handleModalSuccess = async () => {
    if (!modalConfig.campus) return;

    if (modalConfig.type === 'delete') {
      try {
        await deleteDoc(doc(db, 'campuses', modalConfig.campus.id));
      } catch (err) {
        console.error(err);
      }
    } else {
      navigate(`/campus/${modalConfig.campus.id}`);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-stone-800 tracking-tight">校舎一覧</h1>
          <p className="text-stone-500 mt-1">管理する校舎を選択してください</p>
        </div>
        
        {isAdmin && (
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl shadow-sm transition-all font-semibold"
          >
            <Plus size={20} />
            校舎を登録
          </button>
        )}
      </div>

      <AnimatePresence>
        {showAddForm && isAdmin && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <form onSubmit={handleAddCampus} className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-stone-800 flex items-center gap-2">
                <Plus size={20} className="text-emerald-600" />
                新規校舎登録
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-1.5">校舎名</label>
                  <input
                    type="text"
                    required
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="例: 東京校"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-1.5">アクセス用パスワード</label>
                  <input
                    type="password"
                    required
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="任意のパスワード"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 text-stone-500 hover:bg-stone-100 rounded-lg transition-colors"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-emerald-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                >
                  {loading ? '登録中...' : '登録する'}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {campuses.map((campus) => (
          <motion.div
            key={campus.id}
            layout
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="group bg-white rounded-2xl border border-stone-200 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col"
          >
            <div className="p-6 flex-1">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-stone-100 rounded-xl flex items-center justify-center text-stone-500 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
                  <MapPin size={24} />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold bg-stone-100 text-stone-500 px-2 py-1 rounded uppercase tracking-wider">
                    #{campus.campusNumber}
                  </span>
                  {isAdmin && (
                    <div className="relative group/settings">
                      <button className="p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-lg transition-all">
                        <Settings size={18} />
                      </button>
                      <div className="absolute right-0 top-full mt-1 hidden group-hover/settings:block z-10">
                        <button
                          onClick={() => handleDeleteCampusClick(campus)}
                          className="flex items-center gap-2 bg-white border border-stone-200 shadow-lg px-4 py-2 rounded-lg text-red-500 hover:bg-red-50 whitespace-nowrap text-sm font-medium"
                        >
                          <Trash2 size={14} />
                          校舎を削除
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              <h3 className="text-xl font-bold text-stone-800 mb-1">{campus.name}</h3>
              <p className="text-stone-500 text-sm flex items-center gap-1">
                <Lock size={12} />
                パスワード保護
              </p>
            </div>

            <button
              onClick={() => handleEnterCampusClick(campus)}
              className="w-full bg-stone-50 border-t border-stone-100 py-4 px-6 flex items-center justify-between text-stone-600 font-semibold hover:bg-emerald-600 hover:text-white transition-all group"
            >
              <span>校舎に入る</span>
              <ArrowRight size={18} className="transform group-hover:translate-x-1 transition-transform" />
            </button>
          </motion.div>
        ))}

        {campuses.length === 0 && (
          <div className="col-span-full py-20 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-stone-100 rounded-full text-stone-400 mb-4">
              <School size={32} />
            </div>
            <p className="text-stone-500">登録されている校舎がありません</p>
          </div>
        )}
      </div>

      <CampusPasswordModal
        isOpen={modalConfig.isOpen}
        onClose={() => setModalConfig({ ...modalConfig, isOpen: false })}
        onSuccess={handleModalSuccess}
        title={modalConfig.type === 'delete' ? '校舎の削除' : '校舎へのアクセス'}
        description={modalConfig.type === 'delete' 
          ? `「${modalConfig.campus?.name}」を削除するにはパスワードを入力してください` 
          : `「${modalConfig.campus?.name}」のパスワードを入力してください`}
        correctPassword={modalConfig.campus?.password || ''}
        actionLabel={modalConfig.type === 'delete' ? '削除する' : '校舎に入る'}
        isDelete={modalConfig.type === 'delete'}
      />
    </div>
  );
}
