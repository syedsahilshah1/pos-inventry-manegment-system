import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  BookOpen, 
  Users, 
  BarChart3, 
  Settings, 
  LogOut, 
  Receipt,
  Truck,
  BookMarked
} from 'lucide-react';

const Sidebar = ({ isCollapsed, toggleSidebar }) => {
  const { currentUser, permissions, logout, demoMode } = useAuth();

  const menuItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { path: '/sales', label: 'Sales (POS)', icon: ShoppingCart, show: permissions.canSale },
    { path: '/purchases', label: 'Purchases', icon: Truck, show: permissions.canSale },
    { path: '/items', label: 'Books (Inventory)', icon: BookOpen, show: permissions.canInventory },
    { path: '/parties', label: 'Parties Ledger', icon: Users, show: permissions.canSale || permissions.canInventory },
    { path: '/expenses', label: 'Expenses', icon: Receipt, show: permissions.canSale },
    { path: '/reports', label: 'Financial Reports', icon: BarChart3, show: permissions.canReports },
    { path: '/settings', label: 'Settings', icon: Settings, show: permissions.canSettings },
  ];

  return (
    <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      {/* Brand Logo Header */}
      <div style={{
        height: 'var(--header-height)',
        padding: '0 24px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        borderBottom: '1px solid var(--border-color)',
        overflow: 'hidden',
        whiteSpace: 'nowrap'
      }}>
        <BookMarked size={28} className="text-accent" style={{ color: 'var(--accent)', flexShrink: 0 }} />
        {!isCollapsed && (
          <span style={{ 
            fontSize: '1.25rem', 
            fontWeight: 800, 
            letterSpacing: '-0.02em',
            color: 'var(--text-primary)'
          }}>
            BOOKSHOP<span style={{ color: 'var(--accent)' }}>POS</span>
          </span>
        )}
      </div>

      {/* Navigation List */}
      <nav style={{
        flex: 1,
        padding: '20px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        overflowY: 'auto'
      }}>
        {menuItems.map((item) => {
          if (!item.show) return null;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => {
                if (window.innerWidth < 768) {
                  toggleSidebar();
                }
              }}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                padding: '12px 14px',
                borderRadius: 'var(--radius-sm)',
                color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                backgroundColor: isActive ? 'var(--accent-light)' : 'transparent',
                borderLeft: isActive ? '3px solid var(--accent)' : '3px solid transparent',
                transition: 'all var(--transition-fast)',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              })}
            >
              <item.icon size={20} style={{ flexShrink: 0 }} />
              {!isCollapsed && <span style={{ fontSize: '0.95rem', fontWeight: 500 }}>{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* User Information Profile Section */}
      <div style={{
        padding: '16px',
        borderTop: '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        overflow: 'hidden'
      }}>
        {!isCollapsed && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span style={{ 
              fontSize: '0.9rem', 
              fontWeight: 600, 
              color: 'var(--text-primary)',
              textOverflow: 'ellipsis',
              overflow: 'hidden',
              whiteSpace: 'nowrap'
            }}>
              {currentUser?.displayName || 'User Account'}
            </span>
            <span style={{ 
              fontSize: '0.75rem', 
              color: 'var(--text-muted)',
              textOverflow: 'ellipsis',
              overflow: 'hidden',
              whiteSpace: 'nowrap'
            }}>
              {currentUser?.email}
            </span>
          </div>
        )}

        <button
          onClick={logout}
          className="btn btn-secondary"
          style={{
            width: '100%',
            padding: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isCollapsed ? 'center' : 'flex-start',
            gap: '12px',
            backgroundColor: 'transparent',
            borderColor: 'var(--border-color)',
            color: 'var(--danger)'
          }}
        >
          <LogOut size={18} />
          {!isCollapsed && <span style={{ fontSize: '0.9rem' }}>Log Out</span>}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
