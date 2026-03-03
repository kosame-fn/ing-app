/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useParams } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebase';
import { UserProfile } from './types';

// Components
import Login from './components/Login';
import Signup from './components/Signup';
import CampusList from './components/CampusList';
import CampusDashboard from './components/CampusDashboard';
import Navbar from './components/Navbar';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
      
      // Check local storage for admin status (simplified for this demo)
      const adminStatus = localStorage.getItem(`isAdmin_${user?.uid}`);
      setIsAdmin(adminStatus === 'true');
    });
    return () => unsubscribe();
  }, []);

  const toggleAdmin = (status: boolean) => {
    if (user) {
      setIsAdmin(status);
      localStorage.setItem(`isAdmin_${user.uid}`, status.toString());
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-stone-50">
        <div className="animate-pulse text-stone-400 font-medium">読み込み中...</div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-stone-50 text-stone-900 font-sans">
        {user && <Navbar user={user} isAdmin={isAdmin} onToggleAdmin={toggleAdmin} />}
        <main className="container mx-auto px-4 py-8">
          <Routes>
            <Route path="/login" element={!user ? <Login /> : <Navigate to="/" />} />
            <Route path="/signup" element={!user ? <Signup /> : <Navigate to="/" />} />
            
            <Route path="/" element={user ? <CampusList isAdmin={isAdmin} /> : <Navigate to="/login" />} />
            <Route path="/campus/:campusId" element={user ? <CampusDashboard isAdmin={isAdmin} /> : <Navigate to="/login" />} />
            
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
