import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, isFirebaseConfigured } from '../services/firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  updateProfile 
} from 'firebase/auth';
import { dbService } from '../services/db';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [permissions, setPermissions] = useState({
    canSale: false,
    canInventory: false,
    canReports: false,
    canSettings: false
  });

  // Load user permissions from DB helper
  const loadUserPermissions = async (user) => {
    try {
      const perms = await dbService.getUserPermissions(user.uid, user.email);
      setPermissions(perms);
    } catch (error) {
      console.error("Error loading permissions", error);
      // Fallback safe permissions
      setPermissions({
        canSale: true,
        canInventory: false,
        canReports: false,
        canSettings: false
      });
    }
  };

  useEffect(() => {
    if (isFirebaseConfigured && auth) {
      const unsubscribe = onAuthStateChanged(auth, async (user) => {
        if (user) {
          setCurrentUser(user);
          await loadUserPermissions(user);
        } else {
          setCurrentUser(null);
          setPermissions({
            canSale: false,
            canInventory: false,
            canReports: false,
            canSettings: false
          });
        }
        setLoading(false);
      });
      return unsubscribe;
    } else {
      // Demo Mode Auto Sign In check
      const savedUser = localStorage.getItem('pos_demo_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        setCurrentUser(parsed);
        loadUserPermissions(parsed);
      } else {
        // Automatically set initial cashier/admin login options
        setCurrentUser(null);
      }
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    setLoading(true);
    if (isFirebaseConfigured) {
      try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        await loadUserPermissions(userCredential.user);
        return userCredential.user;
      } catch (error) {
        setLoading(false);
        throw error;
      }
    } else {
      // Local Mock Auth Logic
      // Check mock user records in localStorage
      const users = JSON.parse(localStorage.getItem('pos_users')) || [];
      
      // Default fallback demo users if not present
      let demoUser = users.find(u => u.email === email);
      
      // If mock login checks out
      if (email === 'sahilkhan536ah@gmail.com' && password === 'sahilkhan536ah@gmail.com') {
        demoUser = { uid: 'admin-super-demo', email: 'sahilkhan536ah@gmail.com', displayName: 'Super Admin' };
      } else if (email === 'sk1784083@gmail.com' && password === 'sk1784083@gmail.com') {
        demoUser = { uid: 'admin-sk-demo', email: 'sk1784083@gmail.com', displayName: 'Admin sk' };
      } else if (email === 'cashier@pos.com' && password === 'cashier@pos.com') {
        demoUser = { uid: 'cashier-demo', email: 'cashier@pos.com', displayName: 'Cashier Staff' };
      } else if (demoUser && password === '123456') { // Generic cashier check
        // allow local test login with pwd 123456
      } else {
        setLoading(false);
        throw new Error("Invalid email or password. In Demo Mode, use sahilkhan536ah@gmail.com, sk1784083@gmail.com, or cashier@pos.com.");
      }

      localStorage.setItem('pos_demo_user', JSON.stringify(demoUser));
      setCurrentUser(demoUser);
      await loadUserPermissions(demoUser);
      setLoading(false);
      return demoUser;
    }
  };

  const register = async (email, password, displayName) => {
    setLoading(true);
    if (isFirebaseConfigured) {
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        
        // Update user display name in Firebase Auth
        await updateProfile(userCredential.user, { displayName: displayName });
        
        // Set permissions dynamically based on bootsrapping emails
        let defaultPerm = { canSale: true, canInventory: false, canReports: false, canSettings: false };
        if (email === 'sahilkhan536ah@gmail.com' || email === 'sk1784083@gmail.com') {
          defaultPerm = { canSale: true, canInventory: true, canReports: true, canSettings: true };
        } else {
          // Check if this is the very first user in the database to grant admin rights
          let isFirstUser = false;
          try {
            const existingUsers = await dbService.getUsers();
            isFirstUser = existingUsers.length === 0;
          } catch (e) {
            console.warn("Could not check users database list, default to cashier", e);
          }
          if (isFirstUser) {
            defaultPerm = { canSale: true, canInventory: true, canReports: true, canSettings: true };
          }
        }

        await dbService.updateUserPermissions(userCredential.user.uid, defaultPerm);
        
        // Force refresh user profile object
        const updatedUser = userCredential.user;
        setCurrentUser(updatedUser);
        setPermissions(defaultPerm);
        setLoading(false);
        return updatedUser;
      } catch (error) {
        setLoading(false);
        throw error;
      }
    } else {
      // Mock Register in LocalStorage
      const users = JSON.parse(localStorage.getItem('pos_users')) || [];
      if (users.find(u => u.email === email)) {
        setLoading(false);
        throw new Error("User already exists!");
      }
      
      const newUid = `user_${Math.random().toString(36).substr(2, 9)}`;
      let mockPerm = { canSale: true, canInventory: false, canReports: false, canSettings: false };
      if (email === 'sahilkhan536ah@gmail.com' || email === 'sk1784083@gmail.com') {
        mockPerm = { canSale: true, canInventory: true, canReports: true, canSettings: true };
      }
      const newUser = {
        uid: newUid,
        email,
        displayName,
        permissions: mockPerm
      };
      
      users.push(newUser);
      localStorage.setItem('pos_users', JSON.stringify(users));
      
      // Auto login newly registered demo user
      const demoUser = { uid: newUid, email, displayName };
      localStorage.setItem('pos_demo_user', JSON.stringify(demoUser));
      setCurrentUser(demoUser);
      setPermissions(newUser.permissions);
      setLoading(false);
      return demoUser;
    }
  };

  const logout = async () => {
    setLoading(true);
    if (isFirebaseConfigured) {
      await signOut(auth);
    } else {
      localStorage.removeItem('pos_demo_user');
      setCurrentUser(null);
      setPermissions({
        canSale: false,
        canInventory: false,
        canReports: false,
        canSettings: false
      });
    }
    setLoading(false);
  };

  const value = {
    currentUser,
    permissions,
    loading,
    login,
    register,
    logout,
    demoMode: !isFirebaseConfigured,
    reloadPermissions: () => currentUser && loadUserPermissions(currentUser)
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
