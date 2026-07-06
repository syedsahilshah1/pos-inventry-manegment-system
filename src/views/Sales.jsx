import React, { useState, useEffect, useRef } from 'react';
import { dbService, checkRateLimit } from '../services/db';
import { Search, ShoppingCart, Trash2, Plus, X, Printer, FileDown, ScanBarcode } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Sales = () => {
  const { currentUser } = useAuth();
  const [books, setBooks] = useState([]);
  const [parties, setParties] = useState([]);
  const [salesHistory, setSalesHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  // Cart State
  const [cart, setCart] = useState([]);
  const [activeTab, setActiveTab] = useState('items'); // 'items' or 'checkout'
  const [discount, setDiscount] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [paymentType, setPaymentType] = useState('cash'); // 'cash', 'bank', 'credit'
  const [receivedAmount, setReceivedAmount] = useState('');
  const [receivedPaymentType, setReceivedPaymentType] = useState('cash'); // 'cash' or 'bank'

  // Autocomplete and Scanner Search States
  const [bookSearch, setBookSearch] = useState('');
  const [bookResults, setBookResults] = useState([]);
  const [barcodeSearch, setBarcodeSearch] = useState('');
  
  // Modals
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [invoiceId, setInvoiceId] = useState('');
  const [receiptData, setReceiptData] = useState(null);

  // Form states (customer add)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerDiscountPercentage, setCustomerDiscountPercentage] = useState('0');

  const barcodeInputRef = useRef(null);

  // Fetch items & customers
  const loadData = async () => {
    try {
      setLoading(true);
      const [fetchedBooks, fetchedParties, fetchedSales] = await Promise.all([
        dbService.getItems(),
        dbService.getParties(),
        dbService.getSales()
      ]);
      setBooks(fetchedBooks);
      // Filter out suppliers for sales customers list
      setParties(fetchedParties);
      setSalesHistory(fetchedSales);
    } catch (err) {
      console.error("Error loading POS data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Automate customer discount percentages (e.g. 3% for schools/bulk buyers)
  useEffect(() => {
    if (selectedCustomerId) {
      const customer = parties.find(p => p.id === selectedCustomerId);
      if (customer && customer.discountPercentage > 0) {
        const sub = getSubtotal();
        const calculatedDiscount = Math.round(sub * (customer.discountPercentage / 100));
        setDiscount(String(calculatedDiscount));
      } else {
        setDiscount('');
      }
    } else {
      setDiscount('');
    }
  }, [selectedCustomerId, cart, parties]);

  // Filter books for autocomplete dropdown search
  useEffect(() => {
    if (!bookSearch.trim()) {
      setBookResults([]);
      return;
    }
    const term = bookSearch.toLowerCase();
    const matches = books.filter(b => 
      (b.stock > 0) && (
        (b.name || '').toLowerCase().includes(term) ||
        (b.author || '').toLowerCase().includes(term) ||
        (b.publisher || '').toLowerCase().includes(term) ||
        (b.classVal || '').toLowerCase().includes(term) ||
        (b.isbn || '').includes(term)
      )
    );
    setBookResults(matches.slice(0, 8)); // limit dropdown to 8 books
  }, [bookSearch, books]);

  // Handle barcode quick scan (ISBN entry)
  const handleBarcodeSubmit = (e) => {
    e.preventDefault();
    if (!barcodeSearch.trim()) return;

    // Try finding exact book matching ISBN
    const cleanIsbn = barcodeSearch.trim();
    const matchedBook = books.find(b => b.isbn === cleanIsbn);

    if (matchedBook) {
      if (matchedBook.stock <= 0) {
        alert(`"${matchedBook.name}" is out of stock.`);
      } else {
        addToCart(matchedBook);
        setBarcodeSearch('');
      }
    } else {
      alert(`ISBN Barcode "${cleanIsbn}" not found in inventory catalog.`);
    }
  };

  // Add Item to Cart
  const addToCart = (book) => {
    const existingIndex = cart.findIndex(c => c.itemId === book.id);
    if (existingIndex !== -1) {
      const currentQty = cart[existingIndex].quantity;
      if (currentQty >= book.stock) {
        alert(`Cannot add more. Only ${book.stock} units available in stock.`);
        return;
      }
      const updated = [...cart];
      updated[existingIndex].quantity += 1;
      updated[existingIndex].subtotal = updated[existingIndex].quantity * updated[existingIndex].price;
      setCart(updated);
    } else {
      setCart([...cart, {
        itemId: book.id,
        itemName: book.name,
        isbn: book.isbn || '',
        price: book.price,
        costPrice: book.costPrice || 0,
        quantity: 1,
        subtotal: book.price
      }]);
    }
    // Clear search autocomplete
    setBookSearch('');
    setBookResults([]);
  };

  // Adjust cart item quantities
  const updateQuantity = (itemId, change) => {
    const idx = cart.findIndex(c => c.itemId === itemId);
    if (idx === -1) return;

    const book = books.find(b => b.id === itemId);
    const newQty = cart[idx].quantity + change;

    if (newQty <= 0) {
      // Remove item
      setCart(cart.filter(c => c.itemId !== itemId));
    } else if (newQty > book.stock) {
      alert(`Cannot add more. Only ${book.stock} units in inventory stock.`);
    } else {
      const updated = [...cart];
      updated[idx].quantity = newQty;
      updated[idx].subtotal = newQty * updated[idx].price;
      setCart(updated);
    }
  };

  const removeItem = (itemId) => {
    setCart(cart.filter(c => c.itemId !== itemId));
  };

  // Calculations
  const getSubtotal = () => cart.reduce((sum, item) => sum + item.subtotal, 0);
  const getDiscount = () => Number(discount) || 0;
  const getGrandTotal = () => Math.max(0, getSubtotal() - getDiscount());

  // Add New Customer inline
  const handleAddCustomer = async (e) => {
    e.preventDefault();
    if (!customerName) return;

    try {
      const added = await dbService.addParty({
        name: customerName,
        phone: customerPhone,
        address: customerAddress,
        type: 'customer',
        balance: 0,
        discountPercentage: Number(customerDiscountPercentage) || 0
      });
      setParties(prev => [...prev, added]);
      setSelectedCustomerId(added.id);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setCustomerDiscountPercentage('0');
      setShowCustomerModal(false);
    } catch (err) {
      console.error("Error creating customer profile", err);
    }
  };

  // Submit sale check out
  const handleCheckout = async () => {
    if (!checkRateLimit('checkoutSale', 2500)) {
      alert("Rate limit exceeded. Checkout is already processing...");
      return;
    }
    if (cart.length === 0) {
      alert("Shopping cart is empty. Add books to bill first.");
      return;
    }
    if (paymentType === 'credit' && !selectedCustomerId) {
      alert("Please select a valid customer for credit billing. Credit cannot be given to Walk-in customers.");
      return;
    }

    const subtotal = getSubtotal();
    const disc = getDiscount();
    const total = getGrandTotal();
    const totalCost = cart.reduce((sum, item) => sum + ((item.costPrice || 0) * item.quantity), 0);
    const customerObj = parties.find(p => p.id === selectedCustomerId);

    const partialAmount = paymentType === 'credit' ? (Number(receivedAmount) || 0) : 0;
    if (paymentType === 'credit' && partialAmount > total) {
      alert("Received amount cannot be greater than the grand total.");
      return;
    }

    const saleMeta = {
      customerId: selectedCustomerId,
      customerName: customerObj?.name || 'Walk-in Customer',
      cashierName: currentUser?.displayName || currentUser?.email || 'Staff',
      totalAmount: subtotal,
      discount: disc,
      grandTotal: total,
      totalCost: totalCost,
      paymentType,
      receivedAmount: partialAmount,
      receivedPaymentType: paymentType === 'credit' ? receivedPaymentType : 'cash'
    };

    try {
      setLoading(true);
      const returnedSaleId = await dbService.createSale(saleMeta, cart);
      
      // Save Receipt visual structures
      setReceiptData({
        id: returnedSaleId,
        date: new Date().toISOString(),
        customer: saleMeta.customerName,
        cashierName: saleMeta.cashierName,
        items: [...cart],
        subtotal,
        discount: disc,
        grandTotal: total,
        paymentType,
        receivedAmount: saleMeta.receivedAmount,
        receivedPaymentType: saleMeta.receivedPaymentType
      });

      setInvoiceId(returnedSaleId);
      setCart([]);
      setDiscount('');
      setSelectedCustomerId('');
      setPaymentType('cash');
      setReceivedAmount('');
      setReceivedPaymentType('cash');
      setShowReceiptModal(true);
      
      // Reload books and sales logs
      await loadData();
    } catch (err) {
      alert(`Checkout failed: ${err.message || 'Unknown stock conflict error'}`);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleReprintReceipt = async (sale) => {
    try {
      setLoading(true);
      const items = await dbService.getSaleItems(sale.id);
      setReceiptData({
        id: sale.id,
        date: sale.createdAt,
        customer: sale.customerName || 'Walk-in Customer',
        cashierName: sale.cashierName || 'Staff',
        items: items.map(it => ({
          itemId: it.itemId,
          itemName: it.itemName,
          isbn: it.isbn || '',
          quantity: it.quantity,
          price: it.price,
          subtotal: it.subtotal
        })),
        subtotal: sale.totalAmount,
        discount: sale.discount,
        grandTotal: sale.grandTotal,
        paymentType: sale.paymentType,
        receivedAmount: sale.receivedAmount || 0,
        receivedPaymentType: sale.receivedPaymentType || 'cash'
      });
      setShowReceiptModal(true);
    } catch (err) {
      alert("Error loading receipt details: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Export Sales History to CSV
  const handleExportSales = () => {
    let csv = "Invoice ID,Date,Customer,Total Amount,Discount,Grand Total,Payment Method\n";
    salesHistory.forEach(s => {
      csv += `"${s.id}","${new Date(s.createdAt).toLocaleString()}","${s.customerName}",${s.totalAmount},${s.discount},${s.grandTotal},"${s.paymentType.toUpperCase()}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "sales_billing_history.csv");
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getCustomersList = () => {
    return parties.filter(p => p.type === 'customer');
  };

  return (
    <div className="page-container">
      {/* Title */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1>POS Billing Terminal</h1>
          <p style={{ color: 'var(--text-muted)' }}>Scan barcodes or search book names to ring up sales receipts.</p>
        </div>
        <button className="btn btn-secondary" onClick={handleExportSales}>
          <FileDown size={18} />
          <span>Export Sales History</span>
        </button>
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
          Checkout (Rs. {getGrandTotal().toLocaleString('en-PK')})
        </button>
        <button 
          className={`pos-tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Recent Receipts
        </button>
      </div>

      <div className={`pos-container ${activeTab === 'history' ? 'hidden-mobile' : ''}`}>
        {/* Left Side: Product catalog and search */}
        <div className={`pos-catalog ${activeTab !== 'items' ? 'hidden-mobile' : ''}`}>
          {/* Scanning & Search band */}
          <div className="grid-cols-2" style={{ gap: '16px' }}>
            {/* Barcode scan input */}
            <div className="card" style={{ padding: '16px' }}>
              <form onSubmit={handleBarcodeSubmit}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <ScanBarcode size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      ref={barcodeInputRef}
                      type="text"
                      className="form-control"
                      style={{ paddingLeft: '38px', fontFamily: 'monospace' }}
                      placeholder="Scan Barcode / Enter ISBN..."
                      value={barcodeSearch}
                      onChange={(e) => setBarcodeSearch(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ padding: '10px 14px' }}>Scan</button>
                </div>
              </form>
            </div>

            {/* Book Name Search */}
            <div className="card" style={{ padding: '16px', overflow: 'visible', position: 'relative', zIndex: 10 }}>
              <div className="autocomplete-container">
                <div style={{ position: 'relative' }}>
                  <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    className="form-control"
                    style={{ paddingLeft: '38px' }}
                    placeholder="Search by Title, Author, Publisher, Class..."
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
                            By {book.author || 'Unknown'}{book.classVal ? ` | Class: ${book.classVal}` : ''} | ISBN: {book.isbn || 'N/A'}
                          </span>
                        </div>
                        <div style={{ fontWeight: 600 }}>
                          Rs. {book.price} <span style={{ fontSize: '0.7rem', color: 'var(--accent)', marginLeft: '4px' }}>({book.stock} in stock)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Cart Table list */}
          <div className="card" style={{ flex: 1, padding: '20px', display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '14px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
              Billing items
            </h3>

            {cart.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', padding: '60px 0' }}>
                <ShoppingCart size={40} style={{ marginBottom: '12px', opacity: 0.3 }} />
                <p>Register drawer empty</p>
                <p style={{ fontSize: '0.8rem' }}>Scan a barcode or use the search field to start.</p>
              </div>
            ) : (
              <div className="table-wrapper" style={{ border: 'none' }}>
                <table className="responsive-table">
                  <thead>
                    <tr>
                      <th>Book Description</th>
                      <th>Price</th>
                      <th>Quantity</th>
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
                        <td data-label="Price">Rs. {item.price}</td>
                        <td data-label="Quantity">
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                            <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => updateQuantity(item.itemId, -1)}>-</button>
                            <span style={{ fontWeight: 600, width: '20px', textAlign: 'center' }}>{item.quantity}</span>
                            <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => updateQuantity(item.itemId, 1)}>+</button>
                          </div>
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

        {/* Right Side: Cart Summary & Checkout */}
        <div className={`pos-cart ${activeTab !== 'checkout' ? 'hidden-mobile' : ''}`}>
          <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Checkout Settlement</h3>

            {/* Select Customer */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Select Customer</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  style={{ flex: 1 }}
                >
                  <option value="">Walk-in Customer (No Debt Credit)</option>
                  {getCustomersList().map(cust => (
                    <option key={cust.id} value={cust.id}>{cust.name} {cust.balance !== 0 ? `(Bal: Rs.${cust.balance})` : ''}</option>
                  ))}
                </select>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  style={{ padding: '10px' }}
                  onClick={() => setShowCustomerModal(true)}
                  title="Add Customer Profile"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

             {/* Payment Method */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Payment Method</label>
              <select
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value)}
              >
                <option value="cash">Cash Register Drawer</option>
                <option value="bank">Bank Account Transfer</option>
                <option value="credit">Store Credit Ledger (Book Debt)</option>
              </select>
            </div>

            {paymentType === 'credit' && (
              <>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Paid Cash/Bank Amount (Optional)</label>
                  <input
                    type="number"
                    className="form-control"
                    placeholder="e.g. 2000"
                    min="0"
                    max={getGrandTotal()}
                    value={receivedAmount}
                    onChange={(e) => setReceivedAmount(e.target.value)}
                  />
                  <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '2px', display: 'block' }}>
                    Remaining Rs. {(getGrandTotal() - (Number(receivedAmount) || 0)).toLocaleString('en-PK')} will be charged as credit debt.
                  </small>
                </div>

                {Number(receivedAmount) > 0 && (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Received Via</label>
                    <select
                      value={receivedPaymentType}
                      onChange={(e) => setReceivedPaymentType(e.target.value)}
                    >
                      <option value="cash">Cash Register Drawer</option>
                      <option value="bank">Bank Account Transfer</option>
                    </select>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="cart-items">
            {/* Cart overview small list */}
            {cart.map(item => (
              <div className="cart-item" key={item.itemId}>
                <div className="cart-item-info">
                  <span className="cart-item-name">{item.itemName}</span>
                  <span className="cart-item-meta">{item.quantity} x Rs. {item.price}</span>
                </div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Rs. {item.subtotal}</div>
              </div>
            ))}
          </div>

          {/* Cart totals and checkout */}
          <div className="cart-summary">
            <div className="cart-total-row">
              <span>Cart Subtotal</span>
              <span>Rs. {getSubtotal()}</span>
            </div>

            <div className="cart-total-row" style={{ alignItems: 'center' }}>
              <span>
                Discount (Rs.)
                {selectedCustomerId && parties.find(p => p.id === selectedCustomerId)?.discountPercentage > 0 && (
                  <span className="badge badge-success" style={{ marginLeft: '6px', fontSize: '0.7rem' }}>
                    {parties.find(p => p.id === selectedCustomerId).discountPercentage}% Applied
                  </span>
                )}
              </span>
              <input
                type="number"
                className="form-control"
                style={{ width: '100px', padding: '6px 10px', height: '34px', textAlign: 'right' }}
                placeholder="0"
                min="0"
                max={getSubtotal()}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </div>

            <div className="cart-total-row grand-total">
              <span>Grand Total</span>
              <span>Rs. {getGrandTotal().toLocaleString('en-PK')}</span>
            </div>

            <button
              onClick={handleCheckout}
              className="btn btn-primary"
              style={{ width: '100%', height: '50px', fontSize: '1.05rem', marginTop: '10px' }}
              disabled={cart.length === 0}
            >
              Confirm Checkout & Print
            </button>
          </div>
        </div>
      </div>

      {/* Recent Receipts History Section */}
      <div className={`card pos-history ${activeTab !== 'history' ? 'hidden-mobile' : ''}`} style={{ marginTop: '24px' }}>
        <div className="card-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
            <Printer size={20} className="text-accent" style={{ color: 'var(--accent)' }} />
            <span>Recent Sales Receipts (POS History)</span>
          </h3>
        </div>
        
        {salesHistory.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0', margin: 0 }}>No recent sales invoices recorded.</p>
        ) : (
          <div className="table-wrapper no-min-width">
            <table>
              <thead>
                <tr>
                  <th>Invoice ID</th>
                  <th>Date & Time</th>
                  <th>Customer Name</th>
                  <th>Total Billing</th>
                  <th>Payment Type</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {salesHistory.slice(0, 10).map((sale) => (
                  <tr key={sale.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                      #{sale.id.substring(0, 8).toUpperCase()}
                    </td>
                    <td>{new Date(sale.createdAt).toLocaleString()}</td>
                    <td>{sale.customerName || 'Walk-in Customer'}</td>
                    <td style={{ fontWeight: 600 }}>Rs. {sale.grandTotal.toLocaleString('en-PK')}</td>
                    <td>
                      <span className={`badge ${
                        sale.paymentType === 'cash' ? 'badge-success' :
                        sale.paymentType === 'bank' ? 'badge-primary' :
                        'badge-warning'
                      }`} style={{ textTransform: 'uppercase', fontSize: '0.75rem', fontWeight: 700 }}>
                        {sale.paymentType}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '6px 12px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        onClick={() => handleReprintReceipt(sale)}
                      >
                        <Printer size={14} />
                        <span>View / Reprint</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* --- ADD CUSTOMER QUICK MODAL --- */}
      {showCustomerModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h2>New Customer Profile</h2>
              <button className="btn-icon" onClick={() => setShowCustomerModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddCustomer}>
              <div className="form-group">
                <label>Customer Name *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  autoFocus
                  placeholder="e.g. Hammad Ahmed"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Phone Number</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. 03009876543"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Home Address</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Gulberg, Lahore"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Default Discount Percentage (%)</label>
                <input
                  type="number"
                  className="form-control"
                  min="0"
                  max="100"
                  placeholder="e.g. 3"
                  value={customerDiscountPercentage}
                  onChange={(e) => setCustomerDiscountPercentage(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCustomerModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- PRINT RECEIPT INVOICE MODAL --- */}
      {showReceiptModal && receiptData && (
        <div className="modal-overlay">
          <div className="modal-content print-invoice-modal" style={{ maxWidth: '450px', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}>
            <div className="modal-header">
              <h2>Receipt Generated</h2>
              <button className="btn-icon" onClick={() => setShowReceiptModal(false)}><X size={20} /></button>
            </div>

            {/* Thermal Slip structure */}
            <div style={{
              border: '1px dashed var(--border-color)',
              padding: '24px 16px',
              fontFamily: 'monospace',
              fontSize: '0.88rem',
              backgroundColor: 'rgba(0,0,0,0.1)'
            }}>
              <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{localStorage.getItem('pos_store_name') || 'Al-Rehman Bookstore'}</h3>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  {localStorage.getItem('pos_store_address') || 'Urdu Bazar, Lahore'} | Ph: {localStorage.getItem('pos_store_phone') || '042-37231234'}
                </div>
                <div style={{ borderBottom: '1px dashed var(--border-color)', margin: '12px 0' }}></div>
                <strong>SALE RECEIPT</strong>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '12px', fontSize: '0.8rem' }}>
                <div><strong>Invoice:</strong> #{receiptData.id.substring(0, 8).toUpperCase()}</div>
                <div><strong>Date:</strong> {new Date(receiptData.date).toLocaleString()}</div>
                <div><strong>Customer:</strong> {receiptData.customer}</div>
                <div><strong>Cashier:</strong> {receiptData.cashierName || 'Staff'}</div>
              </div>

              <div style={{ borderBottom: '1px dashed var(--border-color)', margin: '8px 0' }}></div>

              {/* Items details table */}
              <div style={{ width: '100%' }}>
                {receiptData.items.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', margin: '6px 0' }}>
                    <div style={{ flex: 1 }}>
                      <div>{item.itemName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {item.quantity} x Rs. {item.price}
                      </div>
                    </div>
                    <div style={{ fontWeight: 'bold' }}>Rs. {item.subtotal}</div>
                  </div>
                ))}
              </div>

              <div style={{ borderBottom: '1px dashed var(--border-color)', margin: '12px 0' }}></div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.85rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal:</span>
                  <span>Rs. {receiptData.subtotal}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Discount:</span>
                  <span>Rs. {receiptData.discount}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '1rem' }}>
                  <span>Grand Total:</span>
                  <span>Rs. {receiptData.grandTotal}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  <span>Method:</span>
                  <span style={{ textTransform: 'uppercase' }}>
                    {receiptData.paymentType === 'credit' && receiptData.receivedAmount > 0
                      ? `CREDIT + PARTIAL ${receiptData.receivedPaymentType.toUpperCase()}`
                      : receiptData.paymentType
                    }
                  </span>
                </div>
                {receiptData.paymentType === 'credit' && receiptData.receivedAmount > 0 && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      <span>Paid Cash/Bank:</span>
                      <span>Rs. {receiptData.receivedAmount}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 'bold' }}>
                      <span>Remaining Credit:</span>
                      <span>Rs. {receiptData.grandTotal - receiptData.receivedAmount}</span>
                    </div>
                  </>
                )}
              </div>

              <div style={{ borderBottom: '1px dashed var(--border-color)', margin: '16px 0' }}></div>
              <div style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Thank you for your purchase!<br />
                Books are windows to the world.
              </div>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowReceiptModal(false)}>Close</button>
              <button type="button" className="btn btn-primary" onClick={handlePrint}>
                <Printer size={16} />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sales;
