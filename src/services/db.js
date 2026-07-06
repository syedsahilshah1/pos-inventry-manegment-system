import { db, isFirebaseConfigured } from './firebase';
import { 
  collection, 
  getDocs, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  runTransaction,
  query,
  orderBy,
  where,
  getDoc,
  setDoc
} from 'firebase/firestore';

// --- LocalStorage Fallback Helper Functions ---
const getLocal = (key) => JSON.parse(localStorage.getItem(`pos_${key}`)) || [];
const setLocal = (key, data) => localStorage.setItem(`pos_${key}`, JSON.stringify(data));

// Initial Mock Seed Data
const seedInitialData = () => {
  if (!localStorage.getItem('pos_seeded')) {
    const defaultCategories = [
      { id: 'cat-1', name: 'Science Fiction' },
      { id: 'cat-2', name: 'Academic & Reference' },
      { id: 'cat-3', name: 'Children Stories' },
      { id: 'cat-4', name: 'Islamic Literature' }
    ];
    const defaultItems = [
      { id: 'book-1', name: 'The Time Machine', author: 'H.G. Wells', publisher: 'Classic Books', isbn: '9780141439976', categoryId: 'cat-1', classVal: 'Class 9', price: 650, costPrice: 400, stock: 45 },
      { id: 'book-2', name: 'Modern Physics Introduction', author: 'Dr. A. Khan', publisher: 'Oxford Press', isbn: '9780198520115', categoryId: 'cat-2', classVal: 'Class 12', price: 1200, costPrice: 900, stock: 12 },
      { id: 'book-3', name: 'Stories of the Prophets', author: 'Ibn Kathir', publisher: 'Darussalam', isbn: '9786035001090', categoryId: 'cat-4', classVal: 'General Studies', price: 950, costPrice: 700, stock: 30 }
    ];
    const defaultParties = [
      { id: 'party-1', name: 'Ali Raza (Customer)', phone: '03001234567', address: 'Lahore, Pakistan', type: 'customer', balance: 0, createdAt: new Date().toISOString() },
      { id: 'party-2', name: 'Al-Karam Publishers', phone: '04237241234', address: 'Urdu Bazar, Lahore', type: 'supplier', balance: -5000, createdAt: new Date().toISOString() } // negative balance means we owe them
    ];
    const defaultUsers = [
      { uid: 'admin-super-demo', email: 'sahilkhan536ah@gmail.com', displayName: 'Super Admin', permissions: { canSale: true, canInventory: true, canReports: true, canSettings: true } },
      { uid: 'admin-sk-demo', email: 'sk1784083@gmail.com', displayName: 'Admin sk', permissions: { canSale: true, canInventory: true, canReports: true, canSettings: true } },
      { uid: 'cashier-demo', email: 'cashier@pos.com', displayName: 'Cashier Staff', permissions: { canSale: true, canInventory: false, canReports: false, canSettings: false } }
    ];

    setLocal('categories', defaultCategories);
    setLocal('items', defaultItems);
    setLocal('parties', defaultParties);
    setLocal('users', defaultUsers);
    setLocal('sales', []);
    setLocal('sale_items', []);
    setLocal('purchases', []);
    setLocal('purchase_items', []);
    setLocal('expenses', []);
    setLocal('transactions', [
      { id: 'tx-init', type: 'expense', source: 'manual', amount: 5000, account: 'cash', referenceId: '', createdAt: new Date().toISOString(), description: 'Opening Cash Register Float' }
    ]);
    localStorage.setItem('pos_seeded', 'true');
  }
};

// Seed only in local mode
if (!isFirebaseConfigured) {
  seedInitialData();
}

// Generate unique mock ID
const genId = (prefix) => `${prefix}_${Math.random().toString(36).substr(2, 9)}`;

// DB Service Methods
// --- REDIS CACHE, LOAD BALANCER, AND RATE LIMITING SIMULATION LAYERS ---

// Redis-style key-value cache layer (cache-aside pattern)
export const redisCache = {
  store: new Map(),
  
  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      console.log(`%c[Redis Cache] MISS - Key: "${key}"`, 'color: #e67e22; font-weight: bold;');
      return null;
    }
    if (Date.now() > entry.expiry) {
      console.log(`%c[Redis Cache] EXPIRED - Key: "${key}"`, 'color: #95a5a6; font-style: italic;');
      this.store.delete(key);
      return null;
    }
    console.log(`%c[Redis Cache] HIT - Key: "${key}" (Loaded from mock Redis memory)`, 'color: #2ecc71; font-weight: bold;');
    return entry.value;
  },
  
  set(key, value, ttlMs = 15000) { // 15-second TTL
    console.log(`%c[Redis Cache] SET - Key: "${key}", TTL: ${ttlMs}ms`, 'color: #3498db;');
    this.store.set(key, {
      value,
      expiry: Date.now() + ttlMs
    });
  },
  
  invalidate(key) {
    console.log(`%c[Redis Cache] INVALIDATE - Key: "${key}"`, 'color: #e74c3c; font-weight: bold;');
    this.store.delete(key);
  },
  
  clear() {
    this.store.clear();
  }
};

// Round-Robin Load Balancer simulation
export const loadBalancer = {
  servers: ['Node-A (Lahore-Primary)', 'Node-B (Karachi-Secondary)', 'Node-C (Islamabad-Edge)'],
  currentIndex: 0,
  
  routeRequest(actionName) {
    const server = this.servers[this.currentIndex];
    this.currentIndex = (this.currentIndex + 1) % this.servers.length;
    console.log(`%c[Load Balancer] ROUTED "${actionName}" to Server node: "${server}"`, 'color: #9b59b6;');
    return server;
  }
};

// Rate Limiter simulation
const rateLimitStore = new Map();
export const checkRateLimit = (key, limitMs = 2000) => {
  const now = Date.now();
  const lastTime = rateLimitStore.get(key) || 0;
  if (now - lastTime < limitMs) {
    console.warn(`[Rate Limiter] BLOCKED - Action: "${key}" (Wait ${((limitMs - (now - lastTime)) / 1000).toFixed(1)}s)`);
    return false;
  }
  rateLimitStore.set(key, now);
  console.log(`[Rate Limiter] ALLOWED - Action: "${key}"`);
  return true;
};

export const dbService = {
  // --- CATEGORIES ---
  async getCategories() {
    loadBalancer.routeRequest('getCategories');
    const cached = redisCache.get('categories');
    if (cached) return cached;

    let data;
    if (isFirebaseConfigured) {
      const q = query(collection(db, 'categories'), orderBy('name'));
      const snap = await getDocs(q);
      data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } else {
      data = getLocal('categories');
    }
    redisCache.set('categories', data);
    return data;
  },

  async addCategory(name) {
    loadBalancer.routeRequest('addCategory');
    redisCache.invalidate('categories');
    if (isFirebaseConfigured) {
      const docRef = await addDoc(collection(db, 'categories'), { name });
      return { id: docRef.id, name };
    } else {
      const categories = getLocal('categories');
      const newCat = { id: genId('cat'), name };
      categories.push(newCat);
      setLocal('categories', categories);
      return newCat;
    }
  },

  // --- ITEMS (BOOKS) ---
  async getItems() {
    loadBalancer.routeRequest('getItems');
    const cached = redisCache.get('items');
    if (cached) return cached;

    let data;
    if (isFirebaseConfigured) {
      const snap = await getDocs(collection(db, 'items'));
      data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } else {
      data = getLocal('items');
    }
    redisCache.set('items', data);
    return data;
  },

  async addItem(item) {
    loadBalancer.routeRequest('addItem');
    redisCache.invalidate('items');
    const itemData = {
      name: item.name || '',
      author: item.author || '',
      publisher: item.publisher || '',
      isbn: item.isbn || '',
      categoryId: item.categoryId || '',
      classVal: item.classVal || '',
      price: Number(item.price) || 0,
      costPrice: Number(item.costPrice) || 0,
      stock: Number(item.stock) || 0,
      createdAt: new Date().toISOString()
    };
    if (isFirebaseConfigured) {
      const docRef = await addDoc(collection(db, 'items'), itemData);
      return { id: docRef.id, ...itemData };
    } else {
      const items = getLocal('items');
      const newItem = { id: genId('book'), ...itemData };
      items.push(newItem);
      setLocal('items', items);
      return newItem;
    }
  },

  async updateItem(id, item) {
    loadBalancer.routeRequest('updateItem');
    redisCache.invalidate('items');
    const itemData = {
      name: item.name,
      author: item.author,
      publisher: item.publisher,
      isbn: item.isbn,
      categoryId: item.categoryId,
      classVal: item.classVal || '',
      price: Number(item.price),
      costPrice: Number(item.costPrice),
      stock: Number(item.stock)
    };
    if (isFirebaseConfigured) {
      const docRef = doc(db, 'items', id);
      await updateDoc(docRef, itemData);
      return { id, ...itemData };
    } else {
      const items = getLocal('items');
      const idx = items.findIndex(i => i.id === id);
      if (idx !== -1) {
        items[idx] = { ...items[idx], ...itemData };
        setLocal('items', items);
      }
      return { id, ...itemData };
    }
  },

  async deleteItem(id) {
    loadBalancer.routeRequest('deleteItem');
    redisCache.invalidate('items');
    if (isFirebaseConfigured) {
      await deleteDoc(doc(db, 'items', id));
    } else {
      const items = getLocal('items');
      const filtered = items.filter(i => i.id !== id);
      setLocal('items', filtered);
    }
  },

  // --- PARTIES (Customers / Suppliers) ---
  async getParties() {
    loadBalancer.routeRequest('getParties');
    const cached = redisCache.get('parties');
    if (cached) return cached;

    let data;
    if (isFirebaseConfigured) {
      const snap = await getDocs(collection(db, 'parties'));
      data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } else {
      data = getLocal('parties');
    }
    redisCache.set('parties', data);
    return data;
  },

  async addParty(party) {
    loadBalancer.routeRequest('addParty');
    redisCache.invalidate('parties');
    const partyData = {
      name: party.name || '',
      phone: party.phone || '',
      address: party.address || '',
      type: party.type || 'customer',
      balance: Number(party.balance) || 0,
      discountPercentage: Number(party.discountPercentage) || 0,
      createdAt: new Date().toISOString()
    };
    if (isFirebaseConfigured) {
      const docRef = await addDoc(collection(db, 'parties'), partyData);
      return { id: docRef.id, ...partyData };
    } else {
      const parties = getLocal('parties');
      const newParty = { id: genId('party'), ...partyData };
      parties.push(newParty);
      setLocal('parties', parties);
      return newParty;
    }
  },

  async updateParty(id, party) {
    loadBalancer.routeRequest('updateParty');
    redisCache.invalidate('parties');
    const partyData = {
      name: party.name,
      phone: party.phone,
      address: party.address,
      type: party.type,
      balance: Number(party.balance),
      discountPercentage: Number(party.discountPercentage) || 0
    };
    if (isFirebaseConfigured) {
      const docRef = doc(db, 'parties', id);
      await updateDoc(docRef, partyData);
      return { id, ...partyData };
    } else {
      const parties = getLocal('parties');
      const idx = parties.findIndex(p => p.id === id);
      if (idx !== -1) {
        parties[idx] = { ...parties[idx], ...partyData };
        setLocal('parties', parties);
      }
      return { id, ...partyData };
    }
  },

  // --- SALES (Checkout Transactions) ---
  async getSales() {
    loadBalancer.routeRequest('getSales');
    const cached = redisCache.get('sales');
    if (cached) return cached;

    let data;
    if (isFirebaseConfigured) {
      const snap = await getDocs(query(collection(db, 'sales'), orderBy('createdAt', 'desc')));
      data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } else {
      data = getLocal('sales');
    }
    redisCache.set('sales', data);
    return data;
  },

  async getSaleItems(saleId) {
    if (isFirebaseConfigured) {
      // In Firestore we query the subcollection
      const snap = await getDocs(collection(db, 'sales', saleId, 'sale_items'));
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } else {
      const allItems = getLocal('sale_items');
      return allItems.filter(item => item.saleId === saleId);
    }
  },

  async createSale(saleMeta, itemsList) {
    loadBalancer.routeRequest('createSale');
    const saleData = {
      customerId: saleMeta.customerId || '',
      customerName: saleMeta.customerName || 'Walk-in Customer',
      cashierName: saleMeta.cashierName || 'Staff',
      totalAmount: Number(saleMeta.totalAmount),
      discount: Number(saleMeta.discount) || 0,
      grandTotal: Number(saleMeta.grandTotal),
      totalCost: Number(saleMeta.totalCost) || 0,
      paymentType: saleMeta.paymentType || 'cash', // 'cash', 'bank', 'credit'
      receivedAmount: Number(saleMeta.receivedAmount) || 0,
      receivedPaymentType: saleMeta.receivedPaymentType || 'cash',
      createdAt: new Date().toISOString()
    };

    if (isFirebaseConfigured) {
      // Execute Firestore Transaction for Atomicity
      return await runTransaction(db, async (transaction) => {
        // --- 1. ALL READS FIRST ---
        // A. Read item details
        const itemReadResults = [];
        for (const cartItem of itemsList) {
          const itemDocRef = doc(db, 'items', cartItem.itemId);
          const itemDoc = await transaction.get(itemDocRef);
          itemReadResults.push({ ref: itemDocRef, doc: itemDoc, cartItem });
        }

        // B. Read customer details if credit sale
        let partyDoc = null;
        let partyRef = null;
        if (saleData.paymentType === 'credit' && saleData.customerId) {
          partyRef = doc(db, 'parties', saleData.customerId);
          partyDoc = await transaction.get(partyRef);
        }

        // --- 2. VALIDATIONS & PREPARATION ---
        const itemUpdates = [];
        for (const result of itemReadResults) {
          const { ref, doc: itemDoc, cartItem } = result;
          if (!itemDoc.exists()) {
            throw new Error(`Book ID ${cartItem.itemId} does not exist!`);
          }
          const currentStock = itemDoc.data().stock || 0;
          if (currentStock < cartItem.quantity) {
            throw new Error(`Insufficient stock for "${itemDoc.data().name}". Available: ${currentStock}, Requested: ${cartItem.quantity}`);
          }
          itemUpdates.push({ ref, newStock: currentStock - cartItem.quantity });
        }

        // --- 3. ALL WRITES AFTERWARDS ---
        // A. Perform item stock updates
        for (const update of itemUpdates) {
          transaction.update(update.ref, { stock: update.newStock });
        }

        // B. Write Sale Header
        const saleDocRef = doc(collection(db, 'sales'));
        transaction.set(saleDocRef, saleData);

        // C. Write Sale Items
        for (const cartItem of itemsList) {
          const subItemRef = doc(collection(db, 'sales', saleDocRef.id, 'sale_items'));
          transaction.set(subItemRef, {
            itemId: cartItem.itemId,
            itemName: cartItem.itemName,
            isbn: cartItem.isbn || '',
            quantity: cartItem.quantity,
            price: cartItem.price,
            subtotal: cartItem.subtotal
          });
        }

        // D. Update Customer Ledger Balance if Credit sale
        if (partyRef && partyDoc && partyDoc.exists()) {
          const currentBal = partyDoc.data().balance || 0;
          const netCreditAmount = saleData.grandTotal - saleData.receivedAmount;
          transaction.update(partyRef, { balance: currentBal + netCreditAmount });
        }

        // E. Write transaction details for cash/bank payments
        if (saleData.paymentType !== 'credit') {
          const txRef = doc(collection(db, 'transactions'));
          transaction.set(txRef, {
            type: 'income',
            source: 'sale',
            amount: saleData.grandTotal,
            account: saleData.paymentType,
            referenceId: saleDocRef.id,
            createdAt: saleData.createdAt,
            description: `Sale Receipt #${saleDocRef.id.substring(0, 6).toUpperCase()}`
          });
        } else if (saleData.receivedAmount > 0) {
          const txRef = doc(collection(db, 'transactions'));
          transaction.set(txRef, {
            type: 'income',
            source: 'sale',
            amount: saleData.receivedAmount,
            account: saleData.receivedPaymentType,
            referenceId: saleDocRef.id,
            createdAt: saleData.createdAt,
            description: `Partial Cash/Bank Received for Sale Receipt #${saleDocRef.id.substring(0, 6).toUpperCase()}`
          });
        }

        redisCache.invalidate('items');
        redisCache.invalidate('parties');
        redisCache.invalidate('sales');
        redisCache.invalidate('transactions');
        return saleDocRef.id;
      });
    } else {
      // Local Database Transaction logic
      const localItems = getLocal('items');
      const localParties = getLocal('parties');
      const localSales = getLocal('sales');
      const localSaleItems = getLocal('sale_items');
      const localTransactions = getLocal('transactions');

      // 1. Stock check
      for (const cartItem of itemsList) {
        const item = localItems.find(i => i.id === cartItem.itemId);
        if (!item) throw new Error("Item not found");
        if (item.stock < cartItem.quantity) {
          throw new Error(`Insufficient stock for "${item.name}". Available: ${item.stock}`);
        }
      }

      // 2. Decrement stock
      itemsList.forEach(cartItem => {
        const idx = localItems.findIndex(i => i.id === cartItem.itemId);
        localItems[idx].stock -= cartItem.quantity;
      });

      // 3. Write sale
      const saleId = genId('sale');
      const savedSale = { id: saleId, ...saleData };
      localSales.push(savedSale);

      // 4. Write sale items
      itemsList.forEach(cartItem => {
        localSaleItems.push({
          id: genId('sitem'),
          saleId,
          itemId: cartItem.itemId,
          itemName: cartItem.itemName,
          isbn: cartItem.isbn || '',
          quantity: cartItem.quantity,
          price: cartItem.price,
          subtotal: cartItem.subtotal
        });
      });

      // 5. Customer Balance updates
      if (saleData.paymentType === 'credit' && saleData.customerId) {
        const pIdx = localParties.findIndex(p => p.id === saleData.customerId);
        if (pIdx !== -1) {
          const netCreditAmount = saleData.grandTotal - saleData.receivedAmount;
          localParties[pIdx].balance = (localParties[pIdx].balance || 0) + netCreditAmount;
        }
      }

      // 6. Write Transaction log
      if (saleData.paymentType !== 'credit') {
        localTransactions.push({
          id: genId('tx'),
          type: 'income',
          source: 'sale',
          amount: saleData.grandTotal,
          account: saleData.paymentType,
          referenceId: saleId,
          createdAt: saleData.createdAt,
          description: `Sale Receipt #${saleId.substring(5, 11).toUpperCase()}`
        });
      } else if (saleData.receivedAmount > 0) {
        localTransactions.push({
          id: genId('tx'),
          type: 'income',
          source: 'sale',
          amount: saleData.receivedAmount,
          account: saleData.receivedPaymentType,
          referenceId: saleId,
          createdAt: saleData.createdAt,
          description: `Partial Cash/Bank Received for Sale Receipt #${saleId.substring(5, 11).toUpperCase()}`
        });
      }

      // Save arrays
      setLocal('items', localItems);
      setLocal('parties', localParties);
      setLocal('sales', localSales);
      setLocal('sale_items', localSaleItems);
      setLocal('transactions', localTransactions);

      redisCache.invalidate('items');
      redisCache.invalidate('parties');
      redisCache.invalidate('sales');
      redisCache.invalidate('transactions');
      return saleId;
    }
  },

  // --- PURCHASES (Supplier restocking) ---
  async getPurchases() {
    if (isFirebaseConfigured) {
      const snap = await getDocs(query(collection(db, 'purchases'), orderBy('createdAt', 'desc')));
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } else {
      return getLocal('purchases');
    }
  },

  async getPurchaseItems(purchaseId) {
    if (isFirebaseConfigured) {
      const snap = await getDocs(collection(db, 'purchases', purchaseId, 'purchase_items'));
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } else {
      const allItems = getLocal('purchase_items');
      return allItems.filter(item => item.purchaseId === purchaseId);
    }
  },

  async createPurchase(purchaseMeta, itemsList) {
    const purchaseData = {
      supplierId: purchaseMeta.supplierId || '',
      supplierName: purchaseMeta.supplierName || 'General Supplier',
      totalAmount: Number(purchaseMeta.totalAmount),
      paymentType: purchaseMeta.paymentType || 'cash', // 'cash', 'bank', 'credit'
      createdAt: new Date().toISOString()
    };

    if (isFirebaseConfigured) {
      return await runTransaction(db, async (transaction) => {
        // 1. Loop and update stock/cost price of books
        for (const pItem of itemsList) {
          const itemDocRef = doc(db, 'items', pItem.itemId);
          const itemDoc = await transaction.get(itemDocRef);
          if (itemDoc.exists()) {
            const currentStock = itemDoc.data().stock || 0;
            // Increment stock and update cost price
            transaction.update(itemDocRef, { 
              stock: currentStock + pItem.quantity,
              costPrice: pItem.costPrice // update historical cost
            });
          }
        }

        // 2. Write Purchase Header
        const purchaseDocRef = doc(collection(db, 'purchases'));
        transaction.set(purchaseDocRef, purchaseData);

        // 3. Write Purchase Items
        for (const pItem of itemsList) {
          const subItemRef = doc(collection(db, 'purchases', purchaseDocRef.id, 'purchase_items'));
          transaction.set(subItemRef, {
            itemId: pItem.itemId,
            itemName: pItem.itemName,
            quantity: pItem.quantity,
            costPrice: pItem.costPrice,
            subtotal: pItem.subtotal
          });
        }

        // 4. Update Supplier Balance if credit purchase
        if (purchaseData.paymentType === 'credit' && purchaseData.supplierId) {
          const partyRef = doc(db, 'parties', purchaseData.supplierId);
          const partyDoc = await transaction.get(partyRef);
          if (partyDoc.exists()) {
            const currentBal = partyDoc.data().balance || 0;
            // credit purchase increases supplier balance (negative = money we owe them)
            transaction.update(partyRef, { balance: currentBal - purchaseData.totalAmount });
          }
        }

        // 5. Write Transaction log
        if (purchaseData.paymentType !== 'credit') {
          const txRef = doc(collection(db, 'transactions'));
          transaction.set(txRef, {
            type: 'expense',
            source: 'purchase',
            amount: purchaseData.totalAmount,
            account: purchaseData.paymentType,
            referenceId: purchaseDocRef.id,
            createdAt: purchaseData.createdAt,
            description: `Restock Order #${purchaseDocRef.id.substring(0, 6).toUpperCase()}`
          });
        }

        return purchaseDocRef.id;
      });
    } else {
      const localItems = getLocal('items');
      const localParties = getLocal('parties');
      const localPurchases = getLocal('purchases');
      const localPurchaseItems = getLocal('purchase_items');
      const localTransactions = getLocal('transactions');

      // 1. Increment Stock & update cost
      itemsList.forEach(pItem => {
        const idx = localItems.findIndex(i => i.id === pItem.itemId);
        if (idx !== -1) {
          localItems[idx].stock += pItem.quantity;
          localItems[idx].costPrice = pItem.costPrice;
        }
      });

      // 2. Save Purchase
      const purchaseId = genId('purch');
      localPurchases.push({ id: purchaseId, ...purchaseData });

      // 3. Save purchase items
      itemsList.forEach(pItem => {
        localPurchaseItems.push({
          id: genId('pitem'),
          purchaseId,
          itemId: pItem.itemId,
          itemName: pItem.itemName,
          quantity: pItem.quantity,
          costPrice: pItem.costPrice,
          subtotal: pItem.subtotal
        });
      });

      // 4. Update Supplier Balance
      if (purchaseData.paymentType === 'credit' && purchaseData.supplierId) {
        const pIdx = localParties.findIndex(p => p.id === purchaseData.supplierId);
        if (pIdx !== -1) {
          localParties[pIdx].balance = (localParties[pIdx].balance || 0) - purchaseData.totalAmount;
        }
      }

      // 5. Write Transaction log
      if (purchaseData.paymentType !== 'credit') {
        localTransactions.push({
          id: genId('tx'),
          type: 'expense',
          source: 'purchase',
          amount: purchaseData.totalAmount,
          account: purchaseData.paymentType,
          referenceId: purchaseId,
          createdAt: purchaseData.createdAt,
          description: `Restock Order #${purchaseId.substring(5, 11).toUpperCase()}`
        });
      }

      setLocal('items', localItems);
      setLocal('parties', localParties);
      setLocal('purchases', localPurchases);
      setLocal('purchase_items', localPurchaseItems);
      setLocal('transactions', localTransactions);

      return purchaseId;
    }
  },

  // --- EXPENSES ---
  async getExpenses() {
    if (isFirebaseConfigured) {
      const snap = await getDocs(query(collection(db, 'expenses'), orderBy('date', 'desc')));
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } else {
      return getLocal('expenses');
    }
  },

  async addExpense(exp) {
    const expenseData = {
      title: exp.title || '',
      amount: Number(exp.amount) || 0,
      category: exp.category || 'Utilities',
      date: exp.date || new Date().toISOString().split('T')[0],
      account: exp.account || 'cash',
      createdAt: new Date().toISOString()
    };

    if (isFirebaseConfigured) {
      return await runTransaction(db, async (transaction) => {
        const expRef = doc(collection(db, 'expenses'));
        transaction.set(expRef, expenseData);

        const txRef = doc(collection(db, 'transactions'));
        transaction.set(txRef, {
          type: 'expense',
          source: 'expense',
          amount: expenseData.amount,
          account: expenseData.account,
          referenceId: expRef.id,
          createdAt: expenseData.createdAt,
          description: `Expense: ${expenseData.title} (${expenseData.category})`
        });
        return expRef.id;
      });
    } else {
      const localExpenses = getLocal('expenses');
      const localTransactions = getLocal('transactions');

      const expId = genId('exp');
      localExpenses.push({ id: expId, ...expenseData });

      localTransactions.push({
        id: genId('tx'),
        type: 'expense',
        source: 'expense',
        amount: expenseData.amount,
        account: expenseData.account,
        referenceId: expId,
        createdAt: expenseData.createdAt,
        description: `Expense: ${expenseData.title} (${expenseData.category})`
      });

      setLocal('expenses', localExpenses);
      setLocal('transactions', localTransactions);
      return expId;
    }
  },

  // --- TRANSACTIONS LOG (CASHBOOK) ---
  async getTransactions() {
    if (isFirebaseConfigured) {
      const snap = await getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc')));
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } else {
      return getLocal('transactions');
    }
  },

  async addTransaction(tx) {
    const txData = {
      type: tx.type || 'income', // 'income', 'expense'
      source: tx.source || 'manual', // 'sale', 'purchase', 'expense', 'manual'
      amount: Number(tx.amount) || 0,
      account: tx.account || 'cash', // 'cash', 'bank'
      referenceId: tx.referenceId || '',
      createdAt: new Date().toISOString(),
      description: tx.description || 'Manual Transaction adjustment'
    };

    if (isFirebaseConfigured) {
      const docRef = await addDoc(collection(db, 'transactions'), txData);
      return { id: docRef.id, ...txData };
    } else {
      const localTransactions = getLocal('transactions');
      const newTx = { id: genId('tx'), ...txData };
      localTransactions.push(newTx);
      setLocal('transactions', localTransactions);
      return newTx;
    }
  },

  // --- USER ACCESS MANAGEMENT (Admin interface) ---
  async getUsers() {
    if (isFirebaseConfigured) {
      const snap = await getDocs(collection(db, 'users'));
      return snap.docs.map(doc => ({ uid: doc.id, ...doc.data() }));
    } else {
      return getLocal('users');
    }
  },

  async updateUserPermissions(uid, permissions) {
    if (isFirebaseConfigured) {
      const docRef = doc(db, 'users', uid);
      await updateDoc(docRef, { permissions });
      return { uid, permissions };
    } else {
      const users = getLocal('users');
      const idx = users.findIndex(u => u.uid === uid);
      if (idx !== -1) {
        users[idx].permissions = permissions;
        setLocal('users', users);
      }
      return { uid, permissions };
    }
  },

  async getUserPermissions(uid, email = '') {
    // Determine default permissions based on email address
    let defaultPerm = { canSale: true, canInventory: false, canReports: false, canSettings: false };
    if (email === 'sahilkhan536ah@gmail.com' || email === 'sk1784083@gmail.com') {
      defaultPerm = { canSale: true, canInventory: true, canReports: true, canSettings: true };
    }

    if (isFirebaseConfigured) {
      const docRef = doc(db, 'users', uid);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data();
        // Self-healing check: if they are admin, ensure they have admin permissions in database
        if ((email === 'sahilkhan536ah@gmail.com' || email === 'sk1784083@gmail.com') && !data.permissions?.canSettings) {
          await updateDoc(docRef, { permissions: defaultPerm });
          return defaultPerm;
        }
        return data.permissions;
      } else {
        await setDoc(docRef, {
          email,
          permissions: defaultPerm,
          createdAt: new Date().toISOString()
        });
        return defaultPerm;
      }
    } else {
      const users = getLocal('users');
      const user = users.find(u => u.uid === uid || u.email === email);
      if (user) {
        // Self-healing check for local demo mode
        if ((user.email === 'sahilkhan536ah@gmail.com' || user.email === 'sk1784083@gmail.com') && !user.permissions?.canSettings) {
          user.permissions = defaultPerm;
          setLocal('users', users);
        }
        return user.permissions;
      }
      return defaultPerm;
    }
  }
};
