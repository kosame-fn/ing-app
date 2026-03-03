import React, { useState, useEffect } from 'react';
import { collection, addDoc, onSnapshot, query, where, orderBy, serverTimestamp, deleteDoc, doc, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { Campus, Student } from '../types';
import { UserPlus, Trash2, GraduationCap, Hash, User as UserIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface StudentManagementProps {
  campus: Campus;
  isAdmin: boolean;
}

export default function StudentManagement({ campus, isAdmin }: StudentManagementProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState<'1年' | '2年' | '3年'>('1年');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Remove orderBy from server-side query to avoid composite index requirement
    const q = query(
      collection(db, 'students'), 
      where('campusId', '==', campus.id)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const studentData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
      // Sort on client side instead
      const sortedData = studentData.sort((a, b) => a.studentNumber.localeCompare(b.studentNumber));
      setStudents(sortedData);
    }, (error) => {
      console.error("Firestore Error (Students):", error);
    });
    return () => unsubscribe();
  }, [campus.id]);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setLoading(true);
    try {
      const year = new Date().getFullYear().toString();
      const campusNum = campus.campusNumber;
      // Get next student number for this campus
      const nextIndex = (students.length + 1).toString().padStart(2, '0');
      const studentNumber = `${year}${campusNum}${nextIndex}`;

      await addDoc(collection(db, 'students'), {
        name,
        grade,
        studentNumber,
        campusId: campus.id,
        createdAt: serverTimestamp()
      });

      setName('');
      setGrade('1年');
    } catch (err) {
      console.error(err);
      alert('生徒の追加に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'students', studentId));
    } catch (err) {
      console.error(err);
      alert('削除に失敗しました');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Registration Form */}
      <div className="lg:col-span-1">
        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm sticky top-24">
          <h2 className="text-lg font-bold text-stone-800 mb-6 flex items-center gap-2">
            <UserPlus size={20} className="text-emerald-600" />
            生徒を登録
          </h2>
          
          {isAdmin ? (
            <form onSubmit={handleAddStudent} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">氏名</label>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                  placeholder="例: 山田 太郎"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">学年</label>
                <select
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as any)}
                >
                  <option value="1年">1年</option>
                  <option value="2年">2年</option>
                  <option value="3年">3年</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-600 text-white py-3 rounded-xl font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-all shadow-sm"
              >
                {loading ? '登録中...' : '登録する'}
              </button>
            </form>
          ) : (
            <div className="bg-amber-50 border border-amber-100 p-4 rounded-xl text-amber-700 text-sm">
              生徒の登録には管理者権限が必要です。
            </div>
          )}
        </div>
      </div>

      {/* Student List */}
      <div className="lg:col-span-2">
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-stone-100 flex items-center justify-between">
            <h2 className="text-lg font-bold text-stone-800 flex items-center gap-2">
              <GraduationCap size={20} className="text-emerald-600" />
              生徒一覧
            </h2>
            <span className="text-sm text-stone-500 font-medium">合計: {students.length}名</span>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wider font-bold">
                  <th className="px-6 py-4 flex items-center gap-1">
                    <Hash size={14} />
                    生徒番号
                  </th>
                  <th className="px-6 py-4">
                    <div className="flex items-center gap-1">
                      <UserIcon size={14} />
                      氏名
                    </div>
                  </th>
                  <th className="px-6 py-4">学年</th>
                  {isAdmin && <th className="px-6 py-4 text-right">操作</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                <AnimatePresence mode="popLayout">
                  {students.map((student) => (
                    <motion.tr
                      key={student.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="hover:bg-stone-50/50 transition-colors group"
                    >
                      <td className="px-6 py-4 font-mono text-sm text-stone-600">{student.studentNumber}</td>
                      <td className="px-6 py-4 font-bold text-stone-800">{student.name}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-600">
                          {student.grade}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => handleDeleteStudent(student.id)}
                            className="p-2 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                            title="削除"
                          >
                            <Trash2 size={18} />
                          </button>
                        </td>
                      )}
                    </motion.tr>
                  ))}
                </AnimatePresence>
                {students.length === 0 && (
                  <tr>
                    <td colSpan={isAdmin ? 4 : 3} className="px-6 py-12 text-center text-stone-400">
                      生徒が登録されていません
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
