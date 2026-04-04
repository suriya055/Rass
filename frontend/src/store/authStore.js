import { create } from 'zustand';

const useAuthStore = create((set) => ({
  staff: JSON.parse(localStorage.getItem('rass_staff') || 'null'),
  token: localStorage.getItem('rass_token') || null,

  setAuth: (staff, token) => {
    localStorage.setItem('rass_staff', JSON.stringify(staff));
    localStorage.setItem('rass_token', token);
    set({ staff, token });
  },

  logout: () => {
    localStorage.removeItem('rass_staff');
    localStorage.removeItem('rass_token');
    set({ staff: null, token: null });
  },

  isAdmin: () => {
    const staff = JSON.parse(localStorage.getItem('rass_staff') || 'null');
    return staff?.role === 'ADMIN';
  },
}));

export default useAuthStore;
