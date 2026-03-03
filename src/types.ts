export type AttendanceStatus = 'present' | 'absent' | 'late' | 'early_leave' | 'none';

export interface Campus {
  id: string;
  campusNumber: string;
  name: string;
  password: string;
  createdAt: any;
}

export interface Student {
  id: string;
  studentNumber: string;
  name: string;
  grade: '1年' | '2年' | '3年';
  campusId: string;
  createdAt: any;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  updatedBy: string;
  updatedAt: any;
}

export interface UserProfile {
  uid: string;
  email: string | null;
  isAdmin: boolean;
}
