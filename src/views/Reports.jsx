import React, { useState, useEffect } from 'react';
import { dbService } from '../services/db';
import { useAuth } from '../context/AuthContext';
import { FileDown, Calendar, ArrowUpRight, ArrowDownRight, DollarSign, Wallet, Library, CreditCard } from 'lucide-react';

const Reports = () => {
  const { permissions } = useAuth();
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);

  // Report Dates filter
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30); // Default last 30 days
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);

  useEffect(() => {
    const loadReportData = async () => {
      try {
        setLoading(true);
        const [s, exp, itms, txs] = await Promise.all([
          dbService.getSales(),
          dbService.getExpenses(),
          dbService.getItems(),
          dbService.getTransactions()
        ]);
        setSales(s);
        setExpenses(exp);
        setItems(itms);
        setTransactions(txs);
      } catch (err) {
        console.error("Error loading reports database", err);
      } finally {
        setLoading(false);
      }
    };
    loadReportData();
  }, []);

  // Filter lists based on selected date ranges
  const filteredSales = sales.filter(s => {
    const d = s.createdAt?.split('T')[0];
    return d && d >= startDate && d <= endDate;
  });

  const filteredExpenses = expenses.filter(e => {
    return e.date && e.date >= startDate && e.date <= endDate;
  });

  // 1. Calculations - Profit & Loss
  const totalRevenue = filteredSales.reduce((sum, s) => sum + (s.grandTotal || 0), 0);
  const totalCogs = filteredSales.reduce((sum, s) => sum + (s.totalCost || 0), 0);
  const grossProfit = totalRevenue - totalCogs;
  const totalExpensesOut = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const netProfit = grossProfit - totalExpensesOut;

  // 2. Calculations - Stock Worth
  const totalStockCount = items.reduce((sum, i) => sum + (i.stock || 0), 0);
  const stockWorthCost = items.reduce((sum, i) => sum + ((i.stock || 0) * (i.costPrice || 0)), 0);
  const stockWorthRetail = items.reduce((sum, i) => sum + ((i.stock || 0) * (i.price || 0)), 0);
  const unrealizedProfit = stockWorthRetail - stockWorthCost;

  // 3. Cash Flow - Cash vs Bank accounts balances
  let cashBalance = 0;
  let bankBalance = 0;
  transactions.forEach(tx => {
    const isIncome = tx.type === 'income';
    const amt = tx.amount || 0;
    if (tx.account === 'cash') {
      cashBalance += isIncome ? amt : -amt;
    } else if (tx.account === 'bank') {
      bankBalance += isIncome ? amt : -amt;
    }
  });

  // Category wise expense analysis
  const getExpenseBreakdown = () => {
    const breakdown = {};
    filteredExpenses.forEach(e => {
      breakdown[e.category] = (breakdown[e.category] || 0) + e.amount;
    });
    return Object.entries(breakdown).sort((a, b) => b[1] - a[1]);
  };

  const formatCurrency = (val) => {
    return `Rs. ${Number(val).toLocaleString('en-PK')}`;
  };

  // Export Financial Summary to CSV
  const handleExportSummaryCSV = () => {
    const csvContent = 
      `Al-Rehman Bookstore Financial Report\n` +
      `Date Range: ${startDate} to ${endDate}\n\n` +
      `Metric,Amount\n` +
      `Sales Revenue,${totalRevenue}\n` +
      `Cost of Goods Sold (COGS),${totalCogs}\n` +
      `Gross Profit Margin,${grossProfit}\n` +
      `Total Operating Expenses,${totalExpensesOut}\n` +
      `Net Profit/Loss,${netProfit}\n\n` +
      `Current Book Inventory Metrics\n` +
      `Total Books In Stock,${totalStockCount}\n` +
      `Inventory Valuation (At Cost Price),${stockWorthCost}\n` +
      `Inventory Valuation (At Selling Price),${stockWorthRetail}\n` +
      `Projected Profit,${unrealizedProfit}\n\n` +
      `Cashbook Account Registers\n` +
      `Cash-in-hand Register Drawer,${cashBalance}\n` +
      `Bank Account Transfers,${bankBalance}`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bookshop_financial_summary_${startDate}_to_${endDate}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!permissions.canReports) {
    return (
      <div className="page-container">
        <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--danger)' }}>
          <h3>Access Restrained</h3>
          <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>
            You do not possess the required permission claims ('Can View Financial Reports') to view overall financial reports.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="page-container" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Compiling ledger registers and reports...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Title */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1>Financial Reports & Analysis</h1>
          <p style={{ color: 'var(--text-muted)' }}>Monitor revenue graphs, profit margin calculations, and inventory worth audits.</p>
        </div>
        <button className="btn btn-primary" onClick={handleExportSummaryCSV}>
          <FileDown size={18} />
          <span>Export Summary Report</span>
        </button>
      </div>

      {/* Date filter card */}
      <div className="card" style={{ padding: '16px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Calendar size={18} style={{ color: 'var(--text-muted)' }} />
          <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Reporting Period:</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <input
            type="date"
            className="form-control"
            style={{ width: '160px', height: '36px', padding: '6px 10px' }}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <span style={{ color: 'var(--text-muted)' }}>to</span>
          <input
            type="date"
            className="form-control"
            style={{ width: '160px', height: '36px', padding: '6px 10px' }}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>

      {/* Core Profit Loss Grid */}
      <div className="grid-cols-4">
        {/* Card 1: Revenue */}
        <div className="card stats-card success">
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Revenue (Sales)</span>
            <div className="stats-value" style={{ color: 'var(--success)' }}>{formatCurrency(totalRevenue)}</div>
          </div>
          <div className="icon-wrapper">
            <ArrowUpRight size={24} />
          </div>
        </div>

        {/* Card 2: Cost of Books (COGS) */}
        <div className="card stats-card warning">
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Cost of Books Sold (COGS)</span>
            <div className="stats-value" style={{ color: 'var(--warning)' }}>{formatCurrency(totalCogs)}</div>
          </div>
          <div className="icon-wrapper">
            <Library size={24} />
          </div>
        </div>

        {/* Card 3: Expenses */}
        <div className="card stats-card danger">
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Operating Expenses</span>
            <div className="stats-value" style={{ color: 'var(--danger)' }}>{formatCurrency(totalExpensesOut)}</div>
          </div>
          <div className="icon-wrapper">
            <ArrowDownRight size={24} />
          </div>
        </div>

        {/* Card 4: Net Profit */}
        <div className="card stats-card success" style={{
          background: netProfit >= 0 ? 'rgba(74, 222, 128, 0.08)' : 'rgba(239, 68, 68, 0.08)',
          border: netProfit >= 0 ? '1px solid hsla(142, 71%, 45%, 0.2)' : '1px solid hsla(350, 89%, 60%, 0.2)'
        }}>
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Net Business Profit</span>
            <div className="stats-value" style={{ color: netProfit >= 0 ? 'var(--success)' : 'var(--danger)' }}>
              {formatCurrency(netProfit)}
            </div>
          </div>
          <div className="icon-wrapper" style={{
            background: netProfit >= 0 ? 'var(--success-light)' : 'var(--danger-light)',
            color: netProfit >= 0 ? 'var(--success)' : 'var(--danger)'
          }}>
            <DollarSign size={24} />
          </div>
        </div>
      </div>

      {/* Main Grid splits */}
      <div className="grid-split">
        {/* Left Side: Inventory Valuation & Ledger Accounts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Inventory Valuation Card */}
          <div className="card">
            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Library size={18} className="text-accent" style={{ color: 'var(--accent)' }} />
              <span>Inventory Audit Valuation</span>
            </h3>
            
            <div className="grid-cols-3" style={{ gap: '16px' }}>
              <div style={{ padding: '12px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Books in Inventory</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '4px' }}>{totalStockCount} Units</div>
              </div>

              <div style={{ padding: '12px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Worth at Cost Price</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '4px', color: 'var(--text-primary)' }}>
                  {formatCurrency(stockWorthCost)}
                </div>
              </div>

              <div style={{ padding: '12px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Worth at Retail Price</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '4px', color: 'var(--success)' }}>
                  {formatCurrency(stockWorthRetail)}
                </div>
              </div>
            </div>

            <div style={{ 
              marginTop: '16px', 
              fontSize: '0.82rem', 
              color: 'var(--text-muted)', 
              padding: '10px 14px', 
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
              border: '1px dashed var(--border-color)',
              borderRadius: 'var(--radius-sm)',
              display: 'flex',
              justifyContent: 'space-between'
            }}>
              <span>Projected Unrealized Profit Margin:</span>
              <strong style={{ color: 'var(--success)' }}>{formatCurrency(unrealizedProfit)} ({stockWorthCost > 0 ? ((unrealizedProfit / stockWorthCost) * 100).toFixed(1) : 0}%)</strong>
            </div>
          </div>

          {/* Account Balance Cash Register breakdown */}
          <div className="card">
            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Wallet size={18} className="text-accent" style={{ color: 'var(--accent)' }} />
              <span>Available Account Registers Balances</span>
            </h3>

            <div className="grid-cols-2" style={{ gap: '16px' }}>
              <div style={{ padding: '16px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cash Register Drawer</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '4px', color: 'var(--text-primary)' }}>
                    {formatCurrency(cashBalance)}
                  </div>
                </div>
                <Wallet size={24} style={{ opacity: 0.3 }} />
              </div>

              <div style={{ padding: '16px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Bank Account Balance</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '4px', color: 'var(--success)' }}>
                    {formatCurrency(bankBalance)}
                  </div>
                </div>
                <CreditCard size={24} style={{ opacity: 0.3 }} />
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Expense Categories Outflow breakdown */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '16px' }}>Expense Outflow Categories</h3>
          
          {filteredExpenses.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0', flex: 1 }}>No expense outflows logged in this range.</p>
          ) : (
            <div className="table-wrapper no-min-width" style={{ flex: 1 }}>
              <table>
                <thead>
                  <tr>
                    <th>Category Name</th>
                    <th style={{ textAlign: 'right' }}>Total Outflow</th>
                  </tr>
                </thead>
                <tbody>
                  {getExpenseBreakdown().map(([cat, amt], idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 550 }}>{cat}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--danger)' }}>
                        {formatCurrency(amt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Reports;
