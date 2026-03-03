import React, { useState, useEffect, useMemo } from 'react';
import { collection, doc, setDoc, onSnapshot, query, where, serverTimestamp, getDocs } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Campus, Student, AttendanceRecord, AttendanceStatus } from '../types';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Download, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  LogOut as EarlyLeaveIcon,
  BarChart3,
  Table as TableIcon,
  School
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, parseISO, addMonths, subMonths, getDaysInMonth } from 'date-fns';
import { ja } from 'date-fns/locale';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../utils/cn';

interface AttendanceManagementProps {
  campus: Campus;
  isAdmin: boolean;
}

const STATUS_CONFIG: Record<AttendanceStatus, { label: string; icon: any; color: string; bgColor: string; borderColor: string; short: string }> = {
  present: { label: '出席', icon: CheckCircle2, color: 'text-emerald-600', bgColor: 'bg-emerald-50', borderColor: 'border-emerald-200', short: '○' },
  absent: { label: '欠席', icon: XCircle, color: 'text-red-600', bgColor: 'bg-red-50', borderColor: 'border-red-200', short: '×' },
  late: { label: '遅刻', icon: AlertCircle, color: 'text-amber-600', bgColor: 'bg-amber-50', borderColor: 'border-amber-200', short: '△' },
  early_leave: { label: '早退', icon: EarlyLeaveIcon, color: 'text-orange-600', bgColor: 'bg-orange-50', borderColor: 'border-orange-200', short: '▽' },
  none: { label: '未入力', icon: null, color: 'text-stone-400', bgColor: 'bg-stone-50', borderColor: 'border-stone-100', short: '-' },
};

export default function AttendanceManagement({ campus, isAdmin }: AttendanceManagementProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [records, setRecords] = useState<Record<string, AttendanceRecord>>({}); // Key: studentId_date
  const [viewMode, setViewMode] = useState<'daily' | 'monthly' | 'summary'>('daily');

  // Fetch students
  useEffect(() => {
    const q = query(collection(db, 'students'), where('campusId', '==', campus.id));
    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        setStudents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)));
      },
      (error) => {
        console.error("Firestore Error (Students):", error);
      }
    );
    return () => unsubscribe();
  }, [campus.id]);

  // Fetch attendance records for the current month
  useEffect(() => {
    const monthStr = format(currentMonth, 'yyyy-MM');
    const q = collection(db, 'attendance', campus.id, monthStr);
    
    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const newRecords: Record<string, AttendanceRecord> = {};
        snapshot.docs.forEach(doc => {
          newRecords[doc.id] = { id: doc.id, ...doc.data() } as AttendanceRecord;
        });
        setRecords(newRecords);
      },
      (error) => {
        console.error("Firestore Error (Attendance):", error);
      }
    );
    return () => unsubscribe();
  }, [campus.id, currentMonth]);

  const handleStatusChange = async (studentId: string, date: Date, status: AttendanceStatus) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    const monthStr = format(date, 'yyyy-MM');
    const recordId = `${studentId}_${dateStr}`;
    
    try {
      const docRef = doc(db, 'attendance', campus.id, monthStr, recordId);
      await setDoc(docRef, {
        studentId,
        date: dateStr,
        status,
        updatedBy: auth.currentUser?.email || 'unknown',
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error(err);
      alert('保存に失敗しました');
    }
  };

  const getStatus = (studentId: string, date: Date): AttendanceStatus => {
    const dateStr = format(date, 'yyyy-MM-dd');
    const recordId = `${studentId}_${dateStr}`;
    return records[recordId]?.status || 'none';
  };

  const daysInMonth = useMemo(() => {
    return eachDayOfInterval({
      start: startOfMonth(currentMonth),
      end: endOfMonth(currentMonth)
    });
  }, [currentMonth]);

  const stats = useMemo(() => {
    const result: Record<string, { present: number; absent: number; late: number; early: number; total: number; rate: number }> = {};
    
    students.forEach(student => {
      let present = 0, absent = 0, late = 0, early = 0;
      daysInMonth.forEach(day => {
        const status = getStatus(student.id, day);
        if (status === 'present') present++;
        else if (status === 'absent') absent++;
        else if (status === 'late') late++;
        else if (status === 'early_leave') early++;
      });
      
      const totalDays = present + absent + late + early;
      const rate = totalDays > 0 ? Math.round(((present + late + early) / totalDays) * 100) : 0;
      
      result[student.id] = { present, absent, late, early, total: totalDays, rate };
    });
    
    return result;
  }, [students, daysInMonth, records]);

  const exportCSV = () => {
    const headers = ['生徒番号', '氏名', '学年', ...daysInMonth.map(d => format(d, 'd日')), '出席日数', '欠席日数', '遅刻回数', '早退回数', '出席率(%)'];
    const rows = students.map(student => {
      const s = stats[student.id];
      const dailyStatus = daysInMonth.map(d => STATUS_CONFIG[getStatus(student.id, d)].short);
      return [
        student.studentNumber,
        student.name,
        student.grade,
        ...dailyStatus,
        s.present,
        s.absent,
        s.late,
        s.early,
        s.rate
      ];
    });

    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `出席簿_${campus.name}_${format(currentMonth, 'yyyy年MM月')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* View Switcher & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('daily')}
            className={cn(
              "px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2",
              viewMode === 'daily' ? "bg-stone-900 text-white" : "text-stone-500 hover:bg-stone-100"
            )}
          >
            <CalendarIcon size={16} />
            日次入力
          </button>
          <button
            onClick={() => setViewMode('monthly')}
            className={cn(
              "px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2",
              viewMode === 'monthly' ? "bg-stone-900 text-white" : "text-stone-500 hover:bg-stone-100"
            )}
          >
            <TableIcon size={16} />
            月次一覧
          </button>
          <button
            onClick={() => setViewMode('summary')}
            className={cn(
              "px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2",
              viewMode === 'summary' ? "bg-stone-900 text-white" : "text-stone-500 hover:bg-stone-100"
            )}
          >
            <BarChart3 size={16} />
            集計
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-stone-50 p-1 rounded-xl border border-stone-200">
            <button 
              onClick={() => {
                const newDate = subMonths(currentMonth, 1);
                setCurrentMonth(newDate);
                if (viewMode === 'daily') setSelectedDate(startOfMonth(newDate));
              }}
              className="p-1.5 hover:bg-white hover:shadow-sm rounded-lg transition-all text-stone-500"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-bold px-2 text-stone-700">
              {format(currentMonth, 'yyyy年 MM月', { locale: ja })}
            </span>
            <button 
              onClick={() => {
                const newDate = addMonths(currentMonth, 1);
                setCurrentMonth(newDate);
                if (viewMode === 'daily') setSelectedDate(startOfMonth(newDate));
              }}
              className="p-1.5 hover:bg-white hover:shadow-sm rounded-lg transition-all text-stone-500"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <button
            onClick={exportCSV}
            className="flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-2 rounded-xl text-sm font-bold hover:bg-emerald-100 transition-all border border-emerald-200"
          >
            <Download size={16} />
            CSV出力
          </button>
        </div>
      </div>

      {/* Daily Input View */}
      {viewMode === 'daily' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-1">
            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
              <h3 className="text-sm font-bold text-stone-400 uppercase tracking-wider mb-4">日付を選択</h3>
              <div className="grid grid-cols-7 gap-1">
                {['日', '月', '火', '水', '木', '金', '土'].map(d => (
                  <div key={d} className="text-center text-[10px] font-bold text-stone-400 py-1">{d}</div>
                ))}
                {Array.from({ length: startOfMonth(currentMonth).getDay() }).map((_, i) => (
                  <div key={`empty-${i}`} />
                ))}
                {daysInMonth.map(day => (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDate(day)}
                    className={cn(
                      "aspect-square flex items-center justify-center text-sm rounded-lg transition-all",
                      isSameDay(day, selectedDate) 
                        ? "bg-emerald-600 text-white font-bold shadow-md scale-110 z-10" 
                        : "hover:bg-stone-100 text-stone-700"
                    )}
                  >
                    {format(day, 'd')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-stone-100 bg-stone-50/50 flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-stone-800">
                    {format(selectedDate, 'yyyy年MM月dd日 (E)', { locale: ja })}
                  </h2>
                  <p className="text-stone-500 text-sm">出席状況を入力してください</p>
                </div>
                <div className="flex gap-2">
                  {Object.entries(STATUS_CONFIG).filter(([k]) => k !== 'none').map(([key, config]) => (
                    <div key={key} className="flex items-center gap-1 text-[10px] font-bold text-stone-400">
                      <div className={cn("w-2 h-2 rounded-full", config.bgColor.replace('bg-', 'bg-').replace('50', '500'))} />
                      {config.label}
                    </div>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-stone-100">
                {students.map(student => {
                  const currentStatus = getStatus(student.id, selectedDate);
                  return (
                    <div key={student.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-stone-50/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-stone-100 rounded-full flex items-center justify-center text-stone-400 font-bold text-xs">
                          {student.studentNumber.slice(-2)}
                        </div>
                        <div>
                          <div className="font-bold text-stone-800">{student.name}</div>
                          <div className="text-xs text-stone-500">{student.studentNumber} • {student.grade}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
                        {(['present', 'absent', 'late', 'early_leave'] as AttendanceStatus[]).map(status => {
                          const config = STATUS_CONFIG[status];
                          const Icon = config.icon;
                          const isActive = currentStatus === status;
                          return (
                            <button
                              key={status}
                              onClick={() => handleStatusChange(student.id, selectedDate, isActive ? 'none' : status)}
                              className={cn(
                                "flex-1 sm:flex-none flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition-all",
                                isActive 
                                  ? cn(config.bgColor, config.color, "shadow-sm ring-1", config.borderColor) 
                                  : "text-stone-500 hover:bg-white"
                              )}
                            >
                              <Icon size={14} />
                              {config.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {students.length === 0 && (
                  <div className="p-12 text-center text-stone-400">生徒が登録されていません</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Table View */}
      {viewMode === 'monthly' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200">
                  <th className="sticky left-0 z-20 bg-stone-50 px-4 py-3 text-[10px] font-bold text-stone-400 uppercase tracking-wider border-r border-stone-200 min-w-[150px]">生徒 / 日付</th>
                  {daysInMonth.map(day => (
                    <th key={day.toISOString()} className={cn(
                      "px-2 py-3 text-center text-[10px] font-bold border-r border-stone-100 min-w-[32px]",
                      [0, 6].includes(day.getDay()) ? "text-red-400 bg-red-50/30" : "text-stone-400"
                    )}>
                      {format(day, 'd')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {students.map(student => (
                  <tr key={student.id} className="hover:bg-stone-50/50 transition-colors">
                    <td className="sticky left-0 z-10 bg-white px-4 py-3 border-r border-stone-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                      <div className="font-bold text-stone-800 text-sm truncate">{student.name}</div>
                      <div className="text-[10px] text-stone-400 font-mono">{student.studentNumber}</div>
                    </td>
                    {daysInMonth.map(day => {
                      const status = getStatus(student.id, day);
                      const config = STATUS_CONFIG[status];
                      return (
                        <td key={day.toISOString()} className="p-1 border-r border-stone-100 text-center">
                          <div className={cn(
                            "w-7 h-7 mx-auto flex items-center justify-center rounded-md text-xs font-bold transition-all",
                            config.bgColor, config.color
                          )}>
                            {config.short}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Summary View */}
      {viewMode === 'summary' && (
        <div className="grid grid-cols-1 gap-8">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-stone-100 flex items-center justify-between bg-stone-50/50">
              <h2 className="text-lg font-bold text-stone-800">生徒別出席統計</h2>
              <div className="text-sm text-stone-500 font-medium">
                {format(currentMonth, 'yyyy年MM月')}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-stone-50 text-stone-500 text-[10px] font-bold uppercase tracking-wider">
                    <th className="px-6 py-4">生徒</th>
                    <th className="px-6 py-4 text-center">出席日数</th>
                    <th className="px-6 py-4 text-center">欠席日数</th>
                    <th className="px-6 py-4 text-center">遅刻回数</th>
                    <th className="px-6 py-4 text-center">早退回数</th>
                    <th className="px-6 py-4 text-right">出席率</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {students.map(student => {
                    const s = stats[student.id];
                    return (
                      <tr key={student.id} className="hover:bg-stone-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-stone-800">{student.name}</div>
                          <div className="text-xs text-stone-400">{student.grade}</div>
                        </td>
                        <td className="px-6 py-4 text-center font-bold text-emerald-600">{s.present}</td>
                        <td className="px-6 py-4 text-center font-bold text-red-600">{s.absent}</td>
                        <td className="px-6 py-4 text-center font-bold text-amber-600">{s.late}</td>
                        <td className="px-6 py-4 text-center font-bold text-orange-600">{s.early}</td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="w-24 h-2 bg-stone-100 rounded-full overflow-hidden hidden sm:block">
                              <div 
                                className={cn(
                                  "h-full transition-all duration-500",
                                  s.rate > 80 ? "bg-emerald-500" : s.rate > 50 ? "bg-amber-500" : "bg-red-500"
                                )}
                                style={{ width: `${s.rate}%` }}
                              />
                            </div>
                            <span className="font-bold text-stone-800 min-w-[3rem]">{s.rate}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
              <h3 className="text-sm font-bold text-stone-400 uppercase tracking-wider mb-2">校舎全体出席率</h3>
              <div className="text-3xl font-bold text-stone-800">
                {students.length > 0 
                  ? Math.round((Object.values(stats) as any[]).reduce((acc: number, curr: any) => acc + curr.rate, 0) / students.length)
                  : 0}%
              </div>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
              <h3 className="text-sm font-bold text-stone-400 uppercase tracking-wider mb-2">今月の延べ出席数</h3>
              <div className="text-3xl font-bold text-emerald-600">
                {Object.values(stats).reduce((acc: number, curr: any) => acc + curr.present, 0)}回
              </div>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
              <h3 className="text-sm font-bold text-stone-400 uppercase tracking-wider mb-2">今月の延べ欠席数</h3>
              <div className="text-3xl font-bold text-red-600">
                {Object.values(stats).reduce((acc: number, curr: any) => acc + curr.absent, 0)}回
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
