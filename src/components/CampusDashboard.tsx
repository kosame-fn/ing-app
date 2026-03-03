import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { Campus, Student } from '../types';
import { Users, CalendarCheck, ChevronLeft, LayoutDashboard } from 'lucide-react';
import { motion } from 'motion/react';
import StudentManagement from './StudentManagement';
import AttendanceManagement from './AttendanceManagement';
import { cn } from '../utils/cn';

interface CampusDashboardProps {
  isAdmin: boolean;
}

type Tab = 'attendance' | 'students';

export default function CampusDashboard({ isAdmin }: CampusDashboardProps) {
  const { campusId } = useParams<{ campusId: string }>();
  const [campus, setCampus] = useState<Campus | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('attendance');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!campusId) return;

    const fetchCampus = async () => {
      const docRef = doc(db, 'campuses', campusId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setCampus({ id: docSnap.id, ...docSnap.data() } as Campus);
      } else {
        navigate('/');
      }
      setLoading(false);
    };

    fetchCampus();
  }, [campusId, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-pulse text-stone-400">読み込み中...</div>
      </div>
    );
  }

  if (!campus) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="p-2 hover:bg-stone-100 rounded-xl text-stone-500 transition-colors"
          >
            <ChevronLeft size={24} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-stone-800">{campus.name}</h1>
              <span className="text-xs font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded">
                #{campus.campusNumber}
              </span>
            </div>
            <p className="text-stone-500 text-sm">校舎ダッシュボード</p>
          </div>
        </div>

        <div className="flex bg-white p-1 rounded-xl border border-stone-200 shadow-sm">
          <button
            onClick={() => setActiveTab('attendance')}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all",
              activeTab === 'attendance' 
                ? "bg-emerald-600 text-white shadow-sm" 
                : "text-stone-500 hover:bg-stone-50"
            )}
          >
            <CalendarCheck size={18} />
            出席管理
          </button>
          <button
            onClick={() => setActiveTab('students')}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all",
              activeTab === 'students' 
                ? "bg-emerald-600 text-white shadow-sm" 
                : "text-stone-500 hover:bg-stone-50"
            )}
          >
            <Users size={18} />
            生徒管理
          </button>
        </div>
      </div>

      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {activeTab === 'attendance' ? (
          <AttendanceManagement campus={campus} isAdmin={isAdmin} />
        ) : (
          <StudentManagement campus={campus} isAdmin={isAdmin} />
        )}
      </motion.div>
    </div>
  );
}
