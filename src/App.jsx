import React, { useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

// Import Views
import Login from './views/Login';
import Dashboard from './views/Dashboard';
import Items from './views/Items';
import Parties from './views/Parties';
import Sales from './views/Sales';
import Purchases from './views/Purchases';
import Expenses from './views/Expenses';
import Reports from './views/Reports';
import Settings from './views/Settings';

// Import Layout Components
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';

// Protected Route Guard Wrapper
const ProtectedRoute = ({ children, requiredPermission }) => {
  const { currentUser, permissions } = useAuth();
  const location = useLocation();

  if (!currentUser) {
    // Redirect to login but keep current location
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Permission Check
  if (requiredPermission && !permissions[requiredPermission]) {
    // Redirect to dashboard if they don't have access
    return <Navigate to="/" replace />;
  }

  return children;
};

function App() {
  const { currentUser } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(window.innerWidth < 768);

  const toggleSidebar = () => {
    setSidebarCollapsed(prev => !prev);
  };

  return (
    <div className={`app-container ${sidebarCollapsed ? 'collapsed' : ''}`}>
      {currentUser && (
        <Sidebar isCollapsed={sidebarCollapsed} toggleSidebar={toggleSidebar} />
      )}
      
      {currentUser && !sidebarCollapsed && (
        <div 
          className="sidebar-backdrop" 
          onClick={() => setSidebarCollapsed(true)} 
        />
      )}
      
      <div className={`main-content ${!currentUser ? 'no-sidebar' : ''}`}>
        {currentUser && <Navbar toggleSidebar={toggleSidebar} />}
        
        <Routes>
          {/* Public Login Route */}
          <Route 
            path="/login" 
            element={!currentUser ? <Login /> : <Navigate to="/" replace />} 
          />

          {/* Protected Routes */}
          <Route 
            path="/" 
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/sales" 
            element={
              <ProtectedRoute requiredPermission="canSale">
                <Sales />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/purchases" 
            element={
              <ProtectedRoute requiredPermission="canSale">
                <Purchases />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/items" 
            element={
              <ProtectedRoute requiredPermission="canInventory">
                <Items />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/parties" 
            element={
              <ProtectedRoute>
                <Parties />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/expenses" 
            element={
              <ProtectedRoute requiredPermission="canSale">
                <Expenses />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/reports" 
            element={
              <ProtectedRoute requiredPermission="canReports">
                <Reports />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/settings" 
            element={
              <ProtectedRoute requiredPermission="canSettings">
                <Settings />
              </ProtectedRoute>
            } 
          />

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;
