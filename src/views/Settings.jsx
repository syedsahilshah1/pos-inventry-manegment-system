import React, { useState, useEffect } from 'react';
import { dbService } from '../services/db';
import { useAuth } from '../context/AuthContext';
import { Save, UserPlus, Shield, RotateCcw, ShieldCheck, UserCheck, X } from 'lucide-react';

const Settings = () => {
  const { permissions, demoMode, reloadPermissions } = useAuth();
  const [storeName, setStoreName] = useState(localStorage.getItem('pos_store_name') || 'Al-Rehman Bookstore');
  const [storeAddress, setStoreAddress] = useState(localStorage.getItem('pos_store_address') || 'Urdu Bazar, Lahore');
  const [storePhone, setStorePhone] = useState(localStorage.getItem('pos_store_phone') || '042-37231234');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // New user form states
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserDisplayName, setNewUserDisplayName] = useState('');

  const loadUsersList = async () => {
    if (!permissions.canSettings) return;
    try {
      setLoading(true);
      const fetched = await dbService.getUsers();
      setUsers(fetched);
    } catch (err) {
      console.error("Error loading system users list", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsersList();
  }, []);

  const handleSaveStoreSettings = (e) => {
    e.preventDefault();
    if (!storeName.trim()) return;
    localStorage.setItem('pos_store_name', storeName.trim());
    localStorage.setItem('pos_store_address', storeAddress.trim());
    localStorage.setItem('pos_store_phone', storePhone.trim());
    alert("Store configuration updated successfully. Refreshing settings...");
    window.location.reload();
  };

  // Toggle user permissions
  const handleTogglePermission = async (uid, permField) => {
    const userToEdit = users.find(u => u.uid === uid);
    if (!userToEdit) return;

    if (userToEdit.email === 'sahilkhan536ah@gmail.com') {
      alert("Security Block: The permissions of Super Admin (sahilkhan536ah@gmail.com) are locked and cannot be modified or removed.");
      return;
    }

    // Build modified permissions object
    const updatedPermissions = {
      ...userToEdit.permissions,
      [permField]: !userToEdit.permissions[permField]
    };

    try {
      await dbService.updateUserPermissions(uid, updatedPermissions);
      // Update local state
      setUsers(users.map(u => {
        if (u.uid === uid) {
          return { ...u, permissions: updatedPermissions };
        }
        return u;
      }));
      // If we edited our own account, reload sessions
      reloadPermissions();
    } catch (err) {
      console.error("Permission update failed", err);
      alert("Failed to modify user access claims.");
    }
  };

  // Create new user profile
  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newUserEmail || !newUserPassword || !newUserDisplayName) {
      alert("Please fill in email, password, and display name.");
      return;
    }

    try {
      setLoading(true);
      if (demoMode) {
        // Mock add in db.js local seeder
        const localUsers = JSON.parse(localStorage.getItem('pos_users')) || [];
        if (localUsers.find(u => u.email === newUserEmail)) {
          alert("A user with this email already exists!");
          setLoading(false);
          return;
        }
        const newUid = `user_${Math.random().toString(36).substr(2, 9)}`;
        localUsers.push({
          uid: newUid,
          email: newUserEmail,
          displayName: newUserDisplayName,
          permissions: { canSale: true, canInventory: false, canReports: false, canSettings: false }
        });
        localStorage.setItem('pos_users', JSON.stringify(localUsers));
        alert("Mock user account created. Login with password '123456' in demo mode.");
      } else {
        // Initialize a secondary, temporary Firebase App instance to register a user without logging out active Admin session
        const { initializeApp, deleteApp } = await import('firebase/app');
        const { getAuth, createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
        const { firebaseConfig } = await import('../services/firebase');

        const tempApp = initializeApp(firebaseConfig, 'tempRegister');
        const tempAuth = getAuth(tempApp);
        
        try {
          const userCredential = await createUserWithEmailAndPassword(tempAuth, newUserEmail, newUserPassword);
          await updateProfile(userCredential.user, { displayName: newUserDisplayName });
          
          // Save default cashier permissions in Firestore
          const defaultPerm = { canSale: true, canInventory: false, canReports: false, canSettings: false };
          await dbService.updateUserPermissions(userCredential.user.uid, defaultPerm);
          
          alert(`Success! Live account for ${newUserDisplayName} (${newUserEmail}) created successfully.`);
        } finally {
          await deleteApp(tempApp);
        }
      }
      setShowAddUserModal(false);
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserDisplayName('');
      await loadUsersList();
    } catch (err) {
      alert(`Registration failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Reset database values
  const handleResetDatabase = () => {
    if (confirm("CRITICAL WARNING: This will flush ALL transactions, sales, items, and contacts in the database. Continue?")) {
      if (confirm("Double checking: Are you absolutely sure? This cannot be undone.")) {
        localStorage.clear();
        alert("Local storage data cleared. App will reload to initial state.");
        window.location.reload();
      }
    }
  };

  // Seed sample data for testing
  const handleSeedData = () => {
    if (confirm("Populate inventory database with demo data (sales history, expense logs, books)? This adds to current logs.")) {
      // Create some sales logs
      const items = JSON.parse(localStorage.getItem('pos_items')) || [];
      const parties = JSON.parse(localStorage.getItem('pos_parties')) || [];
      const sales = JSON.parse(localStorage.getItem('pos_sales')) || [];
      const sale_items = JSON.parse(localStorage.getItem('pos_sale_items')) || [];
      const transactions = JSON.parse(localStorage.getItem('pos_transactions')) || [];
      const expenses = JSON.parse(localStorage.getItem('pos_expenses')) || [];

      // Create dummy books if empty
      if (items.length === 0) {
        items.push(
          { id: 'b-dummy-1', name: 'Al-Kalam Dictionary', author: 'M. Ilyas', publisher: 'Elm Press', isbn: '9789694120901', categoryId: 'cat-2', price: 1400, costPrice: 950, stock: 24 },
          { id: 'b-dummy-2', name: 'Peer-e-Kamil', author: 'Umera Ahmed', publisher: 'Ferozsons', isbn: '9789694121235', categoryId: 'cat-4', price: 990, costPrice: 700, stock: 18 }
        );
      }

      // Add a client if empty
      let custId = parties[0]?.id || 'p-dummy-c';
      if (parties.length === 0) {
        parties.push(
          { id: 'p-dummy-c', name: 'Zeeshan Malik', phone: '03339090901', address: 'Islamabad', type: 'customer', balance: 1400, createdAt: new Date().toISOString() }
        );
      }

      // Add mock sale
      const saleId1 = `sale_seed_1`;
      sales.push({
        id: saleId1,
        customerId: custId,
        customerName: 'Zeeshan Malik',
        totalAmount: 1400,
        discount: 0,
        grandTotal: 1400,
        totalCost: 950,
        paymentType: 'credit',
        createdAt: new Date(Date.now() - 3600000 * 24).toISOString() // 1 day ago
      });

      sale_items.push({
        id: 'si-seed-1',
        saleId: saleId1,
        itemId: 'b-dummy-1',
        itemName: 'Al-Kalam Dictionary',
        isbn: '9789694120901',
        quantity: 1,
        price: 1400,
        subtotal: 1400
      });

      // Add mock expenses
      expenses.push(
        { id: 'exp-seed-1', title: 'June Shop Tea/Water', amount: 1200, category: 'Office Tea & Refreshments', account: 'cash', date: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString() },
        { id: 'exp-seed-2', title: 'Delivery Carriage Charges', amount: 800, category: 'Transport & Shipping', account: 'cash', date: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString() }
      );

      // Add transaction logs
      transactions.push(
        { id: 'tx-seed-e1', type: 'expense', source: 'expense', amount: 1200, account: 'cash', referenceId: 'exp-seed-1', createdAt: new Date().toISOString(), description: 'Expense: June Shop Tea/Water' },
        { id: 'tx-seed-e2', type: 'expense', source: 'expense', amount: 800, account: 'cash', referenceId: 'exp-seed-2', createdAt: new Date().toISOString(), description: 'Expense: Delivery Carriage Charges' }
      );

      localStorage.setItem('pos_items', JSON.stringify(items));
      localStorage.setItem('pos_parties', JSON.stringify(parties));
      localStorage.setItem('pos_sales', JSON.stringify(sales));
      localStorage.setItem('pos_sale_items', JSON.stringify(sale_items));
      localStorage.setItem('pos_expenses', JSON.stringify(expenses));
      localStorage.setItem('pos_transactions', JSON.stringify(transactions));

      alert("Sample ledger entries successfully seeded into browser database!");
      window.location.reload();
    }
  };

  if (!permissions.canSettings) {
    return (
      <div className="page-container">
        <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--danger)' }}>
          <h3>Access Restrained</h3>
          <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>
            You do not possess the required permission claims ('Can Manage Settings') to view configuration parameters.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Title */}
      <div>
        <h1>System Configurations & Settings</h1>
        <p style={{ color: 'var(--text-muted)' }}>Manage bookstore parameters, clear database records, and control cashier account privileges.</p>
      </div>

      <div className="grid-split">
        {/* Left Side: General Store Setting */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* General settings card */}
          <div className="card">
            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '16px' }}>Bookstore Information</h3>
            <form onSubmit={handleSaveStoreSettings} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Bookstore Name (Printed on invoice slip)</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Store Address</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Store Phone / Contact</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={storePhone}
                  onChange={(e) => setStorePhone(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                <Save size={16} />
                <span>Save Store Profile</span>
              </button>
            </form>
          </div>

          {/* Database Admin Card */}
          <div className="card">
            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '8px', color: 'var(--danger)' }}>System Maintenance</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Utility shortcuts to populate or reset database metrics.
            </p>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              {demoMode && (
                <button className="btn btn-success" onClick={handleSeedData}>
                  <RotateCcw size={16} />
                  <span>Seed Mock Ledger Records</span>
                </button>
              )}

              <button className="btn btn-danger" onClick={handleResetDatabase}>
                <RotateCcw size={16} />
                <span>Flush Entire Database</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Cashiers Account list & Custom Permissions */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card-title">
            <span>User Accounts & Permissions Control</span>
            <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => setShowAddUserModal(true)}>
              <UserPlus size={16} />
              <span>Add User</span>
            </button>
          </div>

          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
            Check/uncheck boxes to grant or restrict specific page modules instantly for staff accounts.
          </p>

          {loading && users.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0' }}>Loading user profiles...</p>
          ) : (
            <div className="table-wrapper no-min-width" style={{ flex: 1 }}>
              <table>
                <thead>
                  <tr>
                    <th>User Details</th>
                    <th style={{ textAlign: 'center' }}>Billing (Sales)</th>
                    <th style={{ textAlign: 'center' }}>Inventory</th>
                    <th style={{ textAlign: 'center' }}>Financials</th>
                    <th style={{ textAlign: 'center' }}>Settings</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(user => (
                    <tr key={user.uid}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{user.displayName}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {user.email}
                          {user.email === 'sahilkhan536ah@gmail.com' && (
                            <span className="badge badge-success" style={{ marginLeft: '8px', fontSize: '0.65rem', padding: '1px 6px' }}>Super Admin</span>
                          )}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                          checked={!!user.permissions?.canSale}
                          disabled={user.email === 'sahilkhan536ah@gmail.com'}
                          onChange={() => handleTogglePermission(user.uid, 'canSale')}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                          checked={!!user.permissions?.canInventory}
                          disabled={user.email === 'sahilkhan536ah@gmail.com'}
                          onChange={() => handleTogglePermission(user.uid, 'canInventory')}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                          checked={!!user.permissions?.canReports}
                          disabled={user.email === 'sahilkhan536ah@gmail.com'}
                          onChange={() => handleTogglePermission(user.uid, 'canReports')}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                          checked={!!user.permissions?.canSettings}
                          disabled={user.uid === 'admin-demo' || user.email === 'sahilkhan536ah@gmail.com'} // Protect root admin
                          onChange={() => handleTogglePermission(user.uid, 'canSettings')}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* --- ADD USER MODAL --- */}
      {showAddUserModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h2>Register Staff Account</h2>
              <button className="btn-icon" onClick={() => setShowAddUserModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="form-group">
                <label>Staff Display Name *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  placeholder="e.g. Bilal Cashier"
                  value={newUserDisplayName}
                  onChange={(e) => setNewUserDisplayName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Login Email Address *</label>
                <input
                  type="email"
                  className="form-control"
                  required
                  placeholder="e.g. bilal@pos.com"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Temporary Password *</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  placeholder="•••••• (min 6 chars)"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddUserModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Account</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
