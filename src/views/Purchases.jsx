import React, { useState, useEffect } from 'react';
import { dbService, checkRateLimit } from '../services/db';
import { Search, Truck, Trash2, Plus, X } from 'lucide-react';

const Purchases = () => {
  const [books, setBooks] = useState([]);
  const [parties, setParties] = useState([]);
  const [purchasesHistory, setPurchasesHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  // Cart State
  const [cart, setCart] = useState([]);
  const [activeTab, setActiveTab] = useState('items'); // 'items' or 'checkout'
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [paymentType, setPaymentType] = useState('cash'); // 'cash', 'bank', 'credit'

  // Autocomplete Search States
  const [bookSearch, setBookSearch] = useState('');
  const [bookResults, setBookResults] = useState([]);

  // Modals
  const [showSupplierModal, setShowSupplierModal] = useState(false);

  // Form states (supplier add)
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [supplierAddress, setSupplierAddress] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [fetchedBooks, fetchedParties, fetchedPurchases] = await Promise.all([
        dbService.getItems(),
        dbService.getParties(),
        dbService.getPurchases()
      ]);
      setBooks(fetchedBooks);
      setParties(fetchedParties);
      setPurchasesHistory(fetchedPurchases);
    } catch (err) {
      console.error("Error loading Purchases data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Autocomplete Book search filter
  useEffect(() => {
    if (!bookSearch.trim()) {
      setBookResults([]);
      return;
    }
    const term = bookSearch.toLowerCase();
    const matches = books.filter(b => 
      (b.name || '').toLowerCase().includes(term) ||
      (b.author || '').toLowerCase().includes(term) ||
      (b.classVal || '').toLowerCase().includes(term) ||
      (b.isbn || '').includes(term)
    );
    setBookResults(matches.slice(0, 8));
  }, [bookSearch, books]);

  // Add Item to Purchases cart
  const addToCart = (book) => {
    const existingIndex = cart.findIndex(c => c.itemId === book.id);
    if (existingIndex !== -1) {
      const updated = [...cart];
      updated[existingIndex].quantity += 1;
      updated[existingIndex].subtotal = updated[existingIndex].quantity * updated[existingIndex].costPrice;
      setCart(updated);
    } else {
      // Use existing costPrice as default purchase cost
      setCart([...cart, {
        itemId: book.id,
        itemName: book.name,
        isbn: book.isbn || '',
        costPrice: book.costPrice || 0,
        quantity: 1,
        subtotal: book.costPrice || 0
      }]);
    }
    setBookSearch('');
    setBookResults([]);
  };

  // Adjust cost price or quantity inline
  const updateCartItem = (itemId, field, value) => {
    const idx = cart.findIndex(c => c.itemId === itemId);
    if (idx === -1) return;

    const updated = [...cart];
    if (field === 'quantity') {
      const q = Math.max(1, Number(value) || 1);
      updated[idx].quantity = q;
    } else if (field === 'costPrice') {
      const cp = Math.max(0, Number(value) || 0);
      updated[idx].costPrice = cp;
    }
    
    updated[idx].subtotal = updated[idx].quantity * updated[idx].costPrice;
    setCart(updated);
  };

  const removeItem = (itemId) => {
    setCart(cart.filter(c => c.itemId !== itemId));
  };

  // Total sums
  const getSubtotal = () => cart.reduce((sum, item) => sum + item.subtotal, 0);

  // Add Supplier inline quick modal
  const handleAddSupplier = async (e) => {
    e.preventDefault();
    if (!supplierName) return;

    try {
      const added = await dbService.addParty({
        name: supplierName,
        phone: supplierPhone,
        address: supplierAddress,
        type: 'supplier',
        balance: 0
      });
      setParties(prev => [...prev, added]);
      setSelectedSupplierId(added.id);
      setSupplierName('');
      setSupplierPhone('');
      setSupplierAddress('');
      setShowSupplierModal(false);
    } catch (err) {
      console.error("Error creating supplier profile", err);
    }
  };

  // Checkout Refill transaction
  const handlePurchaseCheckout = async () => {
    if (!checkRateLimit('checkoutPurchase', 2500)) {
      alert("Rate limit exceeded. Purchase restock is already processing...");
      return;
    }
    if (cart.length === 0) {
      alert("Purchase list is empty. Select books to restock.");
      return;
    }
    if (paymentType === 'credit' && !selectedSupplierId) {
      alert("Please select a valid publisher/supplier for credit purchases.");
      return;
    }

    const subtotal = getSubtotal();
    const supplierObj = parties.find(p => p.id === selectedSupplierId);

    const purchaseMeta = {
      supplierId: selectedSupplierId,
      supplierName: supplierObj?.name || 'General Supplier',
      totalAmount: subtotal,
      paymentType
    };

    try {
      setLoading(true);
      await dbService.createPurchase(purchaseMeta, cart);
      
      alert("Stock successfully replenished and recorded in cashbook ledger!");
      setCart([]);
      setSelectedSupplierId('');
      setPaymentType('cash');
      await loadData();
    } catch (err) {
      alert(`Replenishment failed: ${err.message || 'Verification conflict error'}`);
    } finally {
      setLoading(false);
    }
  };

  const getSuppliersList = () => {
    return parties.filter(p => p.type === 'supplier');
  };

  if (loading && books.length === 0) {
    return (
      <div className="page-container" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading replenishment systems...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Title */}
      <div>
        <h1>Restock & Publisher Purchases</h1>
        <p style={{ color: 'var(--text-muted)' }}>Replenish inventory stock and log wholesale book invoices.</p>
      </div>

      {/* POS Layout Split */}
      <div className="mobile-pos-tabs">
        <button 
          className={`pos-tab-btn ${activeTab === 'items' ? 'active' : ''}`}
          onClick={() => setActiveTab('items')}
        >
          Items ({cart.reduce((sum, item) => sum + item.quantity, 0)})
        </button>
        <button 
          className={`pos-tab-btn ${activeTab === 'checkout' ? 'active' : ''}`}
          onClick={() => setActiveTab('checkout')}
        >
          Checkout (Rs. {getSubtotal().toLocaleString('en-PK')})
        </button>
      </div>

      <div className="pos-container">
        {/* Left Side: Select items */}
        <div className={`pos-catalog ${activeTab !== 'items' ? 'hidden-mobile' : ''}`}>
          {/* Search autocomplete bar */}
          <div className="card" style={{ padding: '16px', overflow: 'visible', position: 'relative', zIndex: 10 }}>
            <div className="autocomplete-container">
              <div style={{ position: 'relative' }}>
                <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  className="form-control"
                  style={{ paddingLeft: '38px' }}
                  placeholder="Search book to buy by Name, Author, Class, ISBN..."
                  value={bookSearch}
                  onChange={(e) => setBookSearch(e.target.value)}
                />
              </div>
              {bookResults.length > 0 && (
                <div className="autocomplete-dropdown">
                  {bookResults.map(book => (
                    <div 
                      key={book.id} 
                      className="autocomplete-item"
                      onClick={() => addToCart(book)}
                    >
                      <div>
                        <strong>{book.name}</strong>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '8px' }}>
                          By {book.author || 'Unknown'}{book.classVal ? ` | Class: ${book.classVal}` : ''}
                        </span>
                      </div>
                      <div style={{ fontWeight: 600 }}>
                        Current Cost: Rs. {book.costPrice} <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: '4px' }}>({book.stock} in stock)</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Cart Table List */}
          <div className="card" style={{ flex: 1, padding: '20px', display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '14px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
              Wholesale Intake Items
            </h3>

            {cart.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', padding: '60px 0' }}>
                <Truck size={40} style={{ marginBottom: '12px', opacity: 0.3 }} />
                <p>No intake entries</p>
                <p style={{ fontSize: '0.8rem' }}>Search book catalog to append Restock list.</p>
              </div>
            ) : (
              <div className="table-wrapper" style={{ border: 'none' }}>
                <table className="responsive-table">
                  <thead>
                    <tr>
                      <th>Book Description</th>
                      <th style={{ width: '130px' }}>Cost Price (Rs.)</th>
                      <th style={{ width: '120px' }}>Quantity</th>
                      <th>Subtotal</th>
                      <th style={{ width: '40px' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {cart.map(item => (
                      <tr key={item.itemId}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{item.itemName}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                            ISBN: {item.isbn || 'N/A'}
                          </div>
                        </td>
                        <td data-label="Cost Price">
                          <input
                            type="number"
                            className="form-control"
                            style={{ height: '34px', padding: '4px 8px' }}
                            min="0"
                            value={item.costPrice}
                            onChange={(e) => updateCartItem(item.itemId, 'costPrice', e.target.value)}
                          />
                        </td>
                        <td data-label="Quantity">
                          <input
                            type="number"
                            className="form-control"
                            style={{ height: '34px', padding: '4px 8px', textAlign: 'center' }}
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateCartItem(item.itemId, 'quantity', e.target.value)}
                          />
                        </td>
                        <td data-label="Subtotal" style={{ fontWeight: 600 }}>Rs. {item.subtotal}</td>
                        <td data-label="Actions">
                          <button className="btn-icon" style={{ color: 'var(--danger)' }} onClick={() => removeItem(item.itemId)}>
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Totals & checkout */}
        <div className={`pos-cart ${activeTab !== 'checkout' ? 'hidden-mobile' : ''}`}>
          <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Invoice Summary</h3>

            {/* Select Supplier */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Select Publisher / Supplier</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  style={{ flex: 1 }}
                >
                  <option value="">General Supplier (Cash Settlement)</option>
                  {getSuppliersList().map(supp => (
                    <option key={supp.id} value={supp.id}>{supp.name} {supp.balance !== 0 ? `(Bal: Rs.${Math.abs(supp.balance)})` : ''}</option>
                  ))}
                </select>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  style={{ padding: '10px' }}
                  onClick={() => setShowSupplierModal(true)}
                  title="Create Supplier Profile"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* Payment Method */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Payment Mode</label>
              <select
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value)}
              >
                <option value="cash">Cash Register Drawer</option>
                <option value="bank">Bank Account Transfer</option>
                <option value="credit">Publisher Credit Ledger (Outstanding Debt)</option>
              </select>
            </div>
          </div>

          <div className="cart-items">
            {cart.map(item => (
              <div className="cart-item" key={item.itemId}>
                <div className="cart-item-info">
                  <span className="cart-item-name">{item.itemName}</span>
                  <span className="cart-item-meta">{item.quantity} units x Rs. {item.costPrice}</span>
                </div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Rs. {item.subtotal}</div>
              </div>
            ))}
          </div>

          {/* Cart totals and checkout */}
          <div className="cart-summary">
            <div className="cart-total-row grand-total" style={{ borderTop: 'none', paddingTop: 0, marginTop: 0 }}>
              <span>Total Payable</span>
              <span>Rs. {getSubtotal().toLocaleString('en-PK')}</span>
            </div>

            <button
              onClick={handlePurchaseCheckout}
              className="btn btn-primary"
              style={{ width: '100%', height: '50px', fontSize: '1.05rem', marginTop: '10px' }}
              disabled={cart.length === 0}
            >
              Log wholesale Intake
            </button>
          </div>
        </div>
      </div>

      {/* --- ADD SUPPLIER MODAL --- */}
      {showSupplierModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h2>New Book Supplier</h2>
              <button className="btn-icon" onClick={() => setShowSupplierModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddSupplier}>
              <div className="form-group">
                <label>Publisher / Firm Name *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  autoFocus
                  placeholder="e.g. Sang-e-Meel Publications"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Office Phone</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. 04237229090"
                  value={supplierPhone}
                  onChange={(e) => setSupplierPhone(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Office Address</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Chowk Urdu Bazar, Lahore"
                  value={supplierAddress}
                  onChange={(e) => setSupplierAddress(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowSupplierModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Purchases;
