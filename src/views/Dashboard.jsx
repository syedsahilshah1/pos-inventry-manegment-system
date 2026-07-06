import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { dbService } from '../services/db';
import { useAuth } from '../context/AuthContext';
import { 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownRight, 
  AlertOctagon, 
  Plus, 
  BookOpen, 
  Users, 
  Receipt,
  ShoppingCart
} from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();
  const { permissions } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    salesToday: 0,
    salesTotal: 0,
    purchasesTotal: 0,
    expensesTotal: 0,
    receivables: 0,
    payables: 0,
    lowStockCount: 0
  });
  const [recentTx, setRecentTx] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        const [items, sales, transactions, parties] = await Promise.all([
          dbService.getItems(),
          dbService.getSales(),
          dbService.getTransactions(),
          dbService.getParties()
        ]);

        // Calculate statistics
        const salesTotal = sales.reduce((sum, s) => sum + (s.grandTotal || 0), 0);
        const lowStock = items.filter(item => (item.stock || 0) <= 8);
        
        // Sum total cash/bank transactions
        let expensesTotal = 0;
        let purchasesTotal = 0;
        
        transactions.forEach(tx => {
          if (tx.type === 'expense') {
            if (tx.source === 'expense') expensesTotal += (tx.amount || 0);
            if (tx.source === 'purchase') purchasesTotal += (tx.amount || 0);
          }
        });

        // Sum receivables (customers owing us) & payables (suppliers we owe)
        let receivables = 0;
        let payables = 0;
        parties.forEach(p => {
          if (p.balance > 0) {
            receivables += p.balance;
          } else if (p.balance < 0) {
            payables += Math.abs(p.balance); // Convert negative balance to positive payable
          }
        });

        // Daily Sales (Today)
        const todayStr = new Date().toISOString().split('T')[0];
        const salesToday = sales
          .filter(s => s.createdAt && s.createdAt.startsWith(todayStr))
          .reduce((sum, s) => sum + (s.grandTotal || 0), 0);

        setStats({
          salesToday,
          salesTotal,
          purchasesTotal,
          expensesTotal,
          receivables,
          payables,
          lowStockCount: lowStock.length
        });

        setRecentTx(transactions.slice(0, 5));
        setLowStockItems(lowStock.slice(0, 5));
      } catch (error) {
        console.error("Error loading dashboard metrics", error);
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  const formatCurrency = (val) => {
    return `Rs. ${Number(val).toLocaleString('en-PK')}`;
  };

  if (loading) {
    return (
      <div className="page-container" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <p style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>Loading Dashboard Metrics...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Header section */}
      <div>
        <h1 style={{ marginBottom: '4px' }}>Welcome Back!</h1>
        <p style={{ color: 'var(--text-muted)' }}>Here's what's happening at your bookstore today.</p>
      </div>

      {/* Stats Cards Band */}
      <div className="grid-cols-4">
        {/* Card 1: Today's Sales */}
        <div className="card stats-card success">
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Today's Sales</span>
            <div className="stats-value" style={{ color: 'var(--success)' }}>{formatCurrency(stats.salesToday)}</div>
          </div>
          <div className="icon-wrapper">
            <ArrowUpRight size={24} />
          </div>
        </div>

        {/* Card 2: Receivables (Customer balances) */}
        <div className="card stats-card">
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Receivables (Book Debt)</span>
            <div className="stats-value">{formatCurrency(stats.receivables)}</div>
          </div>
          <div className="icon-wrapper">
            <TrendingUp size={24} />
          </div>
        </div>

        {/* Card 3: Payables (To Publishers) */}
        <div className="card stats-card danger">
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Payables (To Publishers)</span>
            <div className="stats-value" style={{ color: 'var(--danger)' }}>{formatCurrency(stats.payables)}</div>
          </div>
          <div className="icon-wrapper">
            <ArrowDownRight size={24} />
          </div>
        </div>

        {/* Card 4: Low Stock Alert */}
        <div className="card stats-card warning">
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Low Stock Alert</span>
            <div className="stats-value" style={{ color: 'var(--warning)' }}>{stats.lowStockCount} Books</div>
          </div>
          <div className="icon-wrapper">
            <AlertOctagon size={24} />
          </div>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="card" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '14px', color: 'var(--text-secondary)' }}>Quick Operations</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
          {permissions.canSale && (
            <button className="btn btn-primary" onClick={() => navigate('/sales')}>
              <ShoppingCart size={18} />
              <span>POS Sales Billing</span>
            </button>
          )}
          {permissions.canInventory && (
            <button className="btn btn-secondary" onClick={() => navigate('/items')}>
              <Plus size={18} />
              <span>Add New Book</span>
            </button>
          )}
          {permissions.canSale && (
            <button className="btn btn-secondary" onClick={() => navigate('/expenses')}>
              <Receipt size={18} />
              <span>Log Expense</span>
            </button>
          )}
          {(permissions.canSale || permissions.canInventory) && (
            <button className="btn btn-secondary" onClick={() => navigate('/parties')}>
              <Users size={18} />
              <span>Parties Directory</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Grid Splits */}
      <div className="grid-split">
        {/* Left Side: Recent Cashbook logs */}
        <div className="card">
          <div className="card-title">
            <span>Recent Transactions (Cash Book)</span>
            <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => navigate('/expenses')}>
              View All
            </button>
          </div>
          {recentTx.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0' }}>No recent transactions recorded.</p>
          ) : (
            <div className="table-wrapper no-min-width">
              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Account</th>
                    <th>Type</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTx.map((tx) => (
                    <tr key={tx.id}>
                      <td style={{ fontWeight: 500 }}>
                        {tx.description}
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {tx.createdAt ? new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </div>
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>{tx.account}</td>
                      <td>
                        <span className={`badge ${tx.type === 'income' ? 'badge-success' : 'badge-danger'}`}>
                          {tx.type === 'income' ? 'Cash In' : 'Cash Out'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600, color: tx.type === 'income' ? 'var(--success)' : 'var(--danger)' }}>
                        {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Side: Low Stock Books Warnings */}
        <div className="card">
          <div className="card-title">
            <span>Low Stock Warning</span>
            {permissions.canInventory && (
              <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => navigate('/items')}>
                Restock List
              </button>
            )}
          </div>
          {lowStockItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--success)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>All Stock Levels Healthy!</span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No books are currently running low.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {lowStockItems.map((book) => (
                <div 
                  key={book.id} 
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    backgroundColor: 'rgba(255,255,255,0.02)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-sm)'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{book.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      By {book.author || 'Unknown'} | ISBN: {book.isbn || 'N/A'}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className="badge badge-danger" style={{ fontWeight: 700 }}>
                      {book.stock} left
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
