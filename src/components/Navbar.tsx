import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signOut, User } from 'firebase/auth';
import { auth } from '../firebase';
import { LogOut, Shield, ShieldCheck, School } from 'lucide-react';
import { cn } from '../utils/cn';
import AdminAuthModal from './AdminAuthModal';

interface NavbarProps {
  user: User;
  isAdmin: boolean;
  onToggleAdmin: (status: boolean) => void;
}

export default function Navbar({ user, isAdmin, onToggleAdmin }: NavbarProps) {
  const navigate = useNavigate();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/login');
  };

  const handleAdminAuthClick = () => {
    if (isAdmin) {
      onToggleAdmin(false);
      return;
    }
    setIsModalOpen(true);
  };

  return (
    <>
      <nav className="bg-white border-b border-stone-200 sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div 
            className="flex items-center gap-2 cursor-pointer group"
            onClick={() => navigate('/')}
          >
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-sm group-hover:bg-emerald-700 transition-colors">
              <School size={24} />
            </div>
            <span className="font-bold text-xl tracking-tight text-stone-800">出席管理システム</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={handleAdminAuthClick}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all",
                isAdmin 
                  ? "bg-amber-50 text-amber-700 border border-amber-200" 
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              )}
            >
              {isAdmin ? <ShieldCheck size={16} /> : <Shield size={16} />}
              {isAdmin ? '管理者モード' : '管理者認証'}
            </button>
            
            <div className="h-8 w-px bg-stone-200 mx-1" />
            
            <div className="hidden sm:block text-right">
              <div className="text-xs text-stone-500 font-medium">ログイン中</div>
              <div className="text-sm font-semibold text-stone-700">{user.email}</div>
            </div>

            <button
              onClick={handleLogout}
              className="p-2 text-stone-400 hover:text-red-500 hover:bg-red-50 transition-all rounded-lg"
              title="ログアウト"
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </nav>

      <AdminAuthModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={() => onToggleAdmin(true)} 
      />
    </>
  );
}
