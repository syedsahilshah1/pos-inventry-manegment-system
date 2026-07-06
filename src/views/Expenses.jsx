import React, { useState, useEffect } from 'react';
import { dbService } from '../services/db';
import { Plus, Search, Calendar, FileText, IndianRupee, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Expenses = () => {
  const { permissions } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Modal
  const [showExpenseModal, setShowExpenseModal] = useState(false);

  // Form states
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState('Utilities');
  const [expAccount, setExpAccount] = useState('cash'); // 'cash', 'bank'
  const [expDate, setExpDate] = useState(new Date().toISOString().split('T')[0]);

  const categories = [
    'Utilities (Electricity/Water)',
    'Shop Rent',
    'Staff Salaries & Wages',
    'Stationery & Printing',
    'Office Tea & Refreshments',
    'Transport & Shipping',
    'General Maintenance',
    'Miscellaneous'
  ];

  const loadExpenses = async () => {
    try {
      setLoading(true);
      const fetched = await dbService.getExpenses();
      setExpenses(fetched);
    } catch (err) {
      console.error("Error loading expenses", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, []);

  const filteredExpenses = expenses.filter(exp => {
    const matchesSearch = exp.title?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' ? true : exp.category.startsWith(selectedCategory) || exp.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const getTotalExpenses = () => {
    return filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  };

  const handleOpenAddModal = () => {
    setExpTitle('');
    setExpAmount('');
    setExpCategory('Utilities (Electricity/Water)');
    setExpAccount('cash');
    setExpDate(new Date().toISOString().split('T')[0]);
    setShowExpenseModal(true);
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    if (!expTitle || !expAmount) return;

    try {
      await dbService.addExpense({
        title: expTitle,
        amount: Number(expAmount),
        category: expCategory,
        account: expAccount,
        date: expDate
      });
      setShowExpenseModal(false);
      loadExpenses();
    } catch (err) {
      console.error("Failed to log expense", err);
    }
  };

  const formatCurrency = (val) => {
    return `Rs. ${Number(val).toLocaleString('en-PK')}`;
  };

  if (loading && expenses.length === 0) {
    return (
      <div className="page-container" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading expenses log...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1>Operational Shop Expenses</h1>
          <p style={{ color: 'var(--text-muted)' }}>Record electricity bills, tea overheads, rent, and staff salary logs.</p>
        </div>
        {permissions.canSale && (
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>Log Expense Voucher</span>
          </button>
        )}
      </div>

      {/* Grid Summary Card */}
      <div className="card stats-card danger" style={{ maxWidth: '320px', padding: '18px 24px' }}>
        <div>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Period Outflow</span>
          <div className="stats-value" style={{ color: 'var(--danger)', fontSize: '1.6rem' }}>{formatCurrency(getTotalExpenses())}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '16px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="form-control"
            style={{ paddingLeft: '38px' }}
            placeholder="Search expense voucher title..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <select 
          style={{ width: 'auto', minWidth: '220px' }}
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
        >
          <option value="all">All Expense Categories</option>
          {categories.map((c, idx) => {
            const shortName = c.split(' ')[0]; // Group matching
            return <option key={idx} value={shortName}>{c}</option>;
          })}
        </select>
      </div>

      {/* Expenses Log Table */}
      {filteredExpenses.length === 0 ? (
        <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <FileText size={36} style={{ marginBottom: '12px', opacity: 0.5 }} />
          <h3>No expense vouchers logged</h3>
          <p style={{ fontSize: '0.9rem', marginTop: '6px' }}>Log shop overheads to keep track of Net Profit calculations.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="responsive-table">
            <thead>
              <tr>
                <th>Voucher details</th>
                <th>Category</th>
                <th>Bill Date</th>
                <th>Paid Via</th>
                <th style={{ textAlign: 'right' }}>Voucher Amount</th>
              </tr>
            </thead>
            <tbody>
              {filteredExpenses.map(exp => (
                <tr key={exp.id}>
                  <td style={{ fontWeight: 600 }}>{exp.title}</td>
                  <td data-label="Category">
                    <span className="badge badge-neutral">{exp.category}</span>
                  </td>
                  <td data-label="Bill Date">
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
                      <Calendar size={14} />
                      <span>{exp.date}</span>
                    </div>
                  </td>
                  <td data-label="Paid Via" style={{ textTransform: 'uppercase', fontSize: '0.85rem' }}>{exp.account}</td>
                  <td data-label="Voucher Amount" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--danger)' }}>
                    - {formatCurrency(exp.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* --- LOG EXPENSE MODAL --- */}
      {showExpenseModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h2>Log Shop Expense</h2>
              <button className="btn-icon" onClick={() => setShowExpenseModal(false)}><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveExpense}>
              <div className="form-group">
                <label>Voucher / Bill Title *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  placeholder="e.g. Electric Bill Jun 2026"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Amount Spent (Rs.) *</label>
                <input
                  type="number"
                  className="form-control"
                  required
                  min="1"
                  placeholder="e.g. 8500"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Operational Category</label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                >
                  {categories.map((cat, idx) => (
                    <option key={idx} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Paid Out From</label>
                  <select
                    value={expAccount}
                    onChange={(e) => setExpAccount(e.target.value)}
                  >
                    <option value="cash">Cash Float Drawer</option>
                    <option value="bank">Bank/Card Transfer</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Date of Bill</label>
                  <input
                    type="date"
                    className="form-control"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowExpenseModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-danger">Log Outflow</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Expenses;
