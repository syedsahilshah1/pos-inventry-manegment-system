import React, { useState, useEffect } from 'react';
import { dbService } from '../services/db';
import { Plus, Search, Phone, MapPin, Edit2, History, CreditCard, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Parties = () => {
  const { permissions } = useAuth();
  const [parties, setParties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all', 'customer', 'supplier'

  // Modals state
  const [showPartyModal, setShowPartyModal] = useState(false);
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [editingParty, setEditingParty] = useState(null);
  const [selectedParty, setSelectedParty] = useState(null);

  // Form states
  const [partyName, setPartyName] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [partyAddress, setPartyAddress] = useState('');
  const [partyType, setPartyType] = useState('customer');
  const [partyBalance, setPartyBalance] = useState('0');
  const [partyDiscountPercentage, setPartyDiscountPercentage] = useState('0');

  // Ledger payment form states
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentAccount, setPaymentAccount] = useState('cash'); // 'cash', 'bank'
  const [paymentNote, setPaymentNote] = useState('');
  const [partyLedger, setPartyLedger] = useState([]);

  const loadParties = async () => {
    try {
      setLoading(true);
      const fetched = await dbService.getParties();
      setParties(fetched);
    } catch (err) {
      console.error("Error loading parties", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadParties();
  }, []);

  const filteredParties = parties.filter(p => {
    const matchesSearch = 
      p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone?.includes(searchTerm);
    const matchesType = filterType === 'all' ? true : p.type === filterType;
    return matchesSearch && matchesType;
  });

  const handleOpenAddModal = () => {
    setEditingParty(null);
    setPartyName('');
    setPartyPhone('');
    setPartyAddress('');
    setPartyType('customer');
    setPartyBalance('0');
    setPartyDiscountPercentage('0');
    setShowPartyModal(true);
  };

  const handleOpenEditModal = (party) => {
    setEditingParty(party);
    setPartyName(party.name);
    setPartyPhone(party.phone || '');
    setPartyAddress(party.address || '');
    setPartyType(party.type);
    setPartyBalance(String(party.balance));
    setPartyDiscountPercentage(String(party.discountPercentage || 0));
    setShowPartyModal(true);
  };

  const handleSaveParty = async (e) => {
    e.preventDefault();
    if (!partyName) return;

    const payload = {
      name: partyName,
      phone: partyPhone,
      address: partyAddress,
      type: partyType,
      balance: Number(partyBalance) || 0,
      discountPercentage: Number(partyDiscountPercentage) || 0
    };

    try {
      if (editingParty) {
        await dbService.updateParty(editingParty.id, payload);
      } else {
        await dbService.addParty(payload);
      }
      setShowPartyModal(false);
      loadParties();
    } catch (err) {
      console.error("Failed to save party", err);
    }
  };

  // Open Ledger & Load details
  const handleOpenLedger = async (party) => {
    setSelectedParty(party);
    try {
      setLoading(true);
      // Fetch sales, purchases, and manual transactions related to this party
      const [sales, purchases, transactions] = await Promise.all([
        dbService.getSales(),
        dbService.getPurchases(),
        dbService.getTransactions()
      ]);

      const ledgerLogs = [];

      // Add Sales (Debit events for customer: we gave books, balance increases)
      sales.forEach(sale => {
        if (sale.customerId === party.id) {
          ledgerLogs.push({
            date: sale.createdAt,
            type: 'sale',
            ref: `Receipt #${sale.id.substring(5, 11).toUpperCase()}`,
            description: `Books Sold (Payment: ${sale.paymentType.toUpperCase()})`,
            debit: sale.grandTotal, // positive affect
            credit: 0
          });
        }
      });

      // Add Purchases (Credit events for supplier: they gave books, we owe them)
      purchases.forEach(purch => {
        if (purch.supplierId === party.id) {
          ledgerLogs.push({
            date: purch.createdAt,
            type: 'purchase',
            ref: `Order #${purch.id.substring(5, 11).toUpperCase()}`,
            description: `Books Restocked (Payment: ${purch.paymentType.toUpperCase()})`,
            debit: 0,
            credit: purch.totalAmount // negative affect
          });
        }
      });

      // Add Manual Payments/Receipt transactions
      transactions.forEach(tx => {
        if (tx.referenceId === party.id) {
          const isCustomer = party.type === 'customer';
          ledgerLogs.push({
            date: tx.createdAt,
            type: 'payment',
            ref: `Cashbook Ref`,
            description: tx.description,
            // For customers: when they pay cash, it reduces debt (Credit column)
            // For suppliers: when we pay cash, it reduces debt (Debit column)
            debit: isCustomer ? 0 : tx.amount,
            credit: isCustomer ? tx.amount : 0
          });
        }
      });

      // Sort chronological
      ledgerLogs.sort((a, b) => new Date(a.date) - new Date(b.date));
      setPartyLedger(ledgerLogs);
      setShowLedgerModal(true);
    } catch (err) {
      console.error("Error generating ledger logs", err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenPayment = (party) => {
    setSelectedParty(party);
    setPaymentAmount('');
    setPaymentNote('');
    setShowPaymentModal(true);
  };

  // Submit Settlement Payment
  const handleSavePayment = async (e) => {
    e.preventDefault();
    const amount = Number(paymentAmount);
    if (!amount || amount <= 0) return;

    try {
      const isCustomer = selectedParty.type === 'customer';
      let newBalance = selectedParty.balance;
      let txType = 'income';
      let note = paymentNote;

      if (isCustomer) {
        // Customer paying us: balance decreases
        newBalance -= amount;
        txType = 'income';
        if (!note) note = `Received payment from Customer: ${selectedParty.name}`;
      } else {
        // We pay supplier: supplier balance increases towards zero (i.e. our debt reduces)
        newBalance += amount;
        txType = 'expense';
        if (!note) note = `Paid outstanding to Supplier: ${selectedParty.name}`;
      }

      // 1. Update Party Balance
      await dbService.updateParty(selectedParty.id, {
        ...selectedParty,
        balance: newBalance
      });

      // 2. Add Transaction Log. Set referenceId as party.id to link in ledgers
      await dbService.addTransaction({
        type: txType,
        source: 'manual',
        amount: amount,
        account: paymentAccount,
        referenceId: selectedParty.id,
        description: note
      });

      setShowPaymentModal(false);
      setShowLedgerModal(false);
      loadParties();
      alert("Payment settlement successfully updated in ledger logs!");
    } catch (err) {
      console.error("Payment settlement error", err);
    }
  };

  const formatCurrency = (val) => {
    const isNegative = val < 0;
    const absVal = Math.abs(val);
    const text = `Rs. ${absVal.toLocaleString('en-PK')}`;
    return isNegative ? `-${text}` : text;
  };

  if (loading && parties.length === 0) {
    return (
      <div className="page-container" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading ledger directory...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Header section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1>Parties Ledger Directory</h1>
          <p style={{ color: 'var(--text-muted)' }}>Manage bookstore customers, book suppliers, and view credit balances.</p>
        </div>
        {permissions.canSale && (
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>Add New Contact</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '16px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="form-control"
            style={{ paddingLeft: '38px' }}
            placeholder="Search party by name or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button 
            className={`btn ${filterType === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
            onClick={() => setFilterType('all')}
          >
            All Contacts
          </button>
          <button 
            className={`btn ${filterType === 'customer' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
            onClick={() => setFilterType('customer')}
          >
            Customers
          </button>
          <button 
            className={`btn ${filterType === 'supplier' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
            onClick={() => setFilterType('supplier')}
          >
            Suppliers
          </button>
        </div>
      </div>

      {/* Parties Table */}
      {filteredParties.length === 0 ? (
        <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <Users size={36} style={{ marginBottom: '12px', opacity: 0.5 }} />
          <h3>No contacts recorded</h3>
          <p style={{ fontSize: '0.9rem', marginTop: '6px' }}>Click 'Add New Contact' to create a customer or supplier.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="responsive-table">
            <thead>
              <tr>
                <th>Contact Name</th>
                <th>Type</th>
                <th>Phone Number</th>
                <th>Home Address</th>
                <th>Ledger Balance</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredParties.map(party => {
                const isCustomer = party.type === 'customer';
                const hasDebt = party.balance !== 0;
                
                return (
                  <tr key={party.id}>
                    <td style={{ fontWeight: 600 }}>{party.name}</td>
                    <td data-label="Type">
                      <span className={`badge ${isCustomer ? 'badge-info' : 'badge-neutral'}`}>
                        {isCustomer ? 'Customer' : 'Supplier'}
                      </span>
                      {isCustomer && party.discountPercentage > 0 && (
                        <span className="badge badge-success" style={{ marginLeft: '6px' }}>
                          {party.discountPercentage}% Disc
                        </span>
                      )}
                    </td>
                    <td data-label="Phone" style={{ verticalAlign: 'middle' }}>
                      {party.phone ? (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
                          <Phone size={14} />
                          <span>{party.phone}</span>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>N/A</span>
                      )}
                    </td>
                    <td data-label="Address">
                      {party.address ? (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
                          <MapPin size={14} />
                          <span style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {party.address}
                          </span>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>N/A</span>
                      )}
                    </td>
                    <td data-label="Balance" style={{ fontWeight: 700 }}>
                      <span style={{
                        color: party.balance > 0 
                          ? 'var(--success)' // customer owes us money
                          : party.balance < 0 
                            ? 'var(--danger)' // we owe supplier money
                            : 'var(--text-muted)'
                      }}>
                        {formatCurrency(party.balance)}
                      </span>
                      {party.balance > 0 && <span style={{ fontSize: '0.7rem', color: 'var(--success)', marginLeft: '4px', fontWeight: 500 }}>(Receivable)</span>}
                      {party.balance < 0 && <span style={{ fontSize: '0.7rem', color: 'var(--danger)', marginLeft: '4px', fontWeight: 500 }}>(We owe)</span>}
                    </td>
                    <td data-label="Actions" style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '8px' }}>
                        <button 
                          className="btn-icon" 
                          onClick={() => handleOpenLedger(party)} 
                          title="View Ledger Statement"
                        >
                          <History size={16} />
                        </button>
                        {permissions.canSale && hasDebt && (
                          <button 
                            className="btn-icon" 
                            style={{ color: 'var(--success)' }} 
                            onClick={() => handleOpenPayment(party)} 
                            title="Settle Payment"
                          >
                            <CreditCard size={16} />
                          </button>
                        )}
                        {permissions.canSale && (
                          <button 
                            className="btn-icon" 
                            onClick={() => handleOpenEditModal(party)} 
                            title="Edit Contact"
                          >
                            <Edit2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* --- ADD/EDIT PARTY MODAL --- */}
      {showPartyModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h2>{editingParty ? 'Edit Contact Info' : 'Create Contact Account'}</h2>
              <button className="btn-icon" onClick={() => setShowPartyModal(false)}><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveParty}>
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  placeholder="e.g. Al-Muneer Publishers"
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Contact Phone</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. 03001234567"
                  value={partyPhone}
                  onChange={(e) => setPartyPhone(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Postal Address</label>
                <textarea
                  className="form-control"
                  rows="2"
                  placeholder="Street and City address..."
                  value={partyAddress}
                  onChange={(e) => setPartyAddress(e.target.value)}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Contact Role Type</label>
                  <select
                    value={partyType}
                    onChange={(e) => setPartyType(e.target.value)}
                    disabled={!!editingParty} // Cannot edit role once created
                  >
                    <option value="customer">Customer (Direct retail/school/credit)</option>
                    <option value="supplier">Book Supplier / Publisher</option>
                  </select>
                </div>

                {!editingParty && (
                  <div className="form-group">
                    <label>Opening Debt Balance (Rs.)</label>
                    <input
                      type="number"
                      className="form-control"
                      placeholder="e.g. 0"
                      value={partyBalance}
                      onChange={(e) => setPartyBalance(e.target.value)}
                    />
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {partyType === 'customer' 
                        ? 'Amount customer currently owes you' 
                        : 'Use negative number if you owe money to supplier'}
                    </span>
                  </div>
                )}
              </div>

              {partyType === 'customer' && (
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>Default Discount Percentage (%)</label>
                  <input
                    type="number"
                    className="form-control"
                    min="0"
                    max="100"
                    placeholder="e.g. 3"
                    value={partyDiscountPercentage}
                    onChange={(e) => setPartyDiscountPercentage(e.target.value)}
                  />
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Automatically applied as customer discount in POS billing checkouts
                  </span>
                </div>
              )}

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowPartyModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- DETAILED LEDGER TRANSACTION LOG MODAL --- */}
      {showLedgerModal && selectedParty && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '800px', width: '95%' }}>
            <div className="modal-header">
              <div>
                <h2>{selectedParty.name} Ledger Ledger</h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Category: {selectedParty.type.toUpperCase()} | Net Balance: {formatCurrency(selectedParty.balance)}
                </p>
              </div>
              <button className="btn-icon" onClick={() => setShowLedgerModal(false)}><X size={20} /></button>
            </div>

            <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'flex-end' }}>
              {permissions.canSale && selectedParty.balance !== 0 && (
                <button className="btn btn-success" onClick={() => handleOpenPayment(selectedParty)}>
                  <CreditCard size={16} />
                  <span>Settle Settle</span>
                </button>
              )}
            </div>

            {partyLedger.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', padding: '24px 0', textAlign: 'center' }}>No transactions recorded for this contact ledger.</p>
            ) : (
              <div className="table-wrapper" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                <table className="responsive-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Reference</th>
                      <th>Description</th>
                      <th>Debit (+)</th>
                      <th>Credit (-)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partyLedger.map((log, idx) => (
                      <tr key={idx}>
                        <td>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {new Date(log.date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                          </div>
                        </td>
                        <td data-label="Reference" style={{ fontWeight: 600 }}>{log.ref}</td>
                        <td data-label="Description">{log.description}</td>
                        <td data-label="Debit (+)" style={{ color: 'var(--success)', fontWeight: log.debit > 0 ? 600 : 'normal' }}>
                          {log.debit > 0 ? `+Rs. ${log.debit.toLocaleString('en-PK')}` : '-'}
                        </td>
                        <td data-label="Credit (-)" style={{ color: 'var(--danger)', fontWeight: log.credit > 0 ? 600 : 'normal' }}>
                          {log.credit > 0 ? `-Rs. ${log.credit.toLocaleString('en-PK')}` : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowLedgerModal(false)}>Close Statement</button>
            </div>
          </div>
        </div>
      )}

      {/* --- PAYMENT SETTLEMENT MODAL --- */}
      {showPaymentModal && selectedParty && (
        <div className="modal-overlay" style={{ zIndex: 1200 }}>
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h2>Settle Credit Payment</h2>
              <button className="btn-icon" onClick={() => setShowPaymentModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSavePayment}>
              <div style={{ marginBottom: '14px', fontSize: '0.9rem' }}>
                <strong>Account:</strong> {selectedParty.name} ({selectedParty.type === 'customer' ? 'Customer' : 'Supplier'})
                <div style={{ marginTop: '4px' }}>
                  <strong>Current Debt Balance:</strong>{' '}
                  <span style={{ color: selectedParty.balance > 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 700 }}>
                    {formatCurrency(selectedParty.balance)}
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label>Payment Amount (Rs.) *</label>
                <input
                  type="number"
                  className="form-control"
                  required
                  min="1"
                  max={Math.abs(selectedParty.balance)}
                  placeholder="e.g. 1500"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Deposit Account</label>
                <select
                  value={paymentAccount}
                  onChange={(e) => setPaymentAccount(e.target.value)}
                >
                  <option value="cash">Cash Register Drawer</option>
                  <option value="bank">Bank Account Transfer</option>
                </select>
              </div>

              <div className="form-group">
                <label>Internal Note / Description</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Received partial cash payment"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowPaymentModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-success">Record Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Parties;
