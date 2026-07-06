import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Menu, Sun, Moon, Database, CloudLightning, Shield } from 'lucide-react';

const Navbar = ({ toggleSidebar }) => {
  const { demoMode, permissions } = useAuth();
  const [theme, setTheme] = useState(localStorage.getItem('pos_theme') || 'dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light-theme');
    } else {
      root.classList.remove('light-theme');
    }
    localStorage.setItem('pos_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  // Get active role text
  const getRoleText = () => {
    if (permissions.canSettings) return 'Admin Owner';
    if (permissions.canInventory && permissions.canReports) return 'Manager';
    if (permissions.canSale) return 'Cashier Staff';
    return 'User Account';
  };

  return (
    <header className="top-navbar">
      <div className="navbar-left">
        <button 
          onClick={toggleSidebar}
          className="btn-icon" 
          style={{ padding: '8px', cursor: 'pointer' }}
          title="Toggle Sidebar"
        >
          <Menu size={22} />
        </button>
        <span 
          className="navbar-store-name"
          style={{ 
            fontSize: '1.2rem', 
            fontWeight: 600, 
            letterSpacing: '-0.01em',
            whiteSpace: 'nowrap',
            textOverflow: 'ellipsis',
            overflow: 'hidden'
          }}
        >
          {localStorage.getItem('pos_store_name') || 'Al-Rehman Bookstore'}
        </span>
      </div>

      <div className="navbar-right">
        {/* Database Sync Mode Badge */}
        {demoMode ? (
          <div 
            className="badge badge-warning" 
            style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'help' }}
            title="Running locally on browser storage. Link Firebase in .env to enable cloud sync."
          >
            <Database size={13} />
            <span className="hide-mobile">Demo Mode (Local)</span>
          </div>
        ) : (
          <div 
            className="badge badge-success" 
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            title="Real-time syncing with Google Firebase cloud"
          >
            <CloudLightning size={13} />
            <span className="hide-mobile">Cloud Connected</span>
          </div>
        )}

        {/* User Role Badge */}
        <div 
          className="badge badge-info" 
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Shield size={13} />
          <span className="hide-mobile">{getRoleText()}</span>
        </div>

        {/* Theme Switcher Button */}
        <button 
          onClick={toggleTheme} 
          className="btn-icon"
          style={{ cursor: 'pointer' }}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </div>
    </header>
  );
};

export default Navbar;
