import React, { useState, useEffect } from 'react';
import { dbService, checkRateLimit } from '../services/db';
import { Plus, Search, FileDown, FileUp, Edit2, Trash2, X, Download, BookOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Items = () => {
  const { permissions } = useAuth();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  // Modals state
  const [showItemModal, setShowItemModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Form states
  const [itemName, setItemName] = useState('');
  const [itemAuthor, setItemAuthor] = useState('');
  const [itemPublisher, setItemPublisher] = useState('');
  const [itemIsbn, setItemIsbn] = useState('');
  const [itemCategoryId, setItemCategoryId] = useState('');
  const [itemClass, setItemClass] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCostPrice, setItemCostPrice] = useState('');
  const [itemStock, setItemStock] = useState('');

  const [newCategoryName, setNewCategoryName] = useState('');

  // Load Data
  const loadData = async () => {
    try {
      setLoading(true);
      const [fetchedItems, fetchedCategories] = await Promise.all([
        dbService.getItems(),
        dbService.getCategories()
      ]);
      setItems(fetchedItems);
      setCategories(fetchedCategories);
    } catch (err) {
      console.error("Error loading inventory", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter Items
  const filteredItems = (items || []).filter(item => {
    if (!item) return false;
    const term = searchTerm.toLowerCase();
    const matchesSearch = 
      (item.name || '').toLowerCase().includes(term) ||
      (item.author || '').toLowerCase().includes(term) ||
      (item.publisher || '').toLowerCase().includes(term) ||
      (item.classVal || '').toLowerCase().includes(term) ||
      (item.isbn || '').includes(term);
    const matchesCategory = selectedCategory ? item.categoryId === selectedCategory : true;
    return matchesSearch && matchesCategory;
  });

  // Open Modal for Add
  const handleOpenAddModal = () => {
    setEditingItem(null);
    setItemName('');
    setItemAuthor('');
    setItemPublisher('');
    setItemIsbn('');
    setItemCategoryId(categories && categories.length > 0 && categories[0] ? categories[0].id : '');
    setItemClass('');
    setItemPrice('');
    setItemCostPrice('');
    setItemStock('');
    setShowItemModal(true);
  };

  // Open Modal for Edit
  const handleOpenEditModal = (item) => {
    if (!item) return;
    setEditingItem(item);
    setItemName(item.name || '');
    setItemAuthor(item.author || '');
    setItemPublisher(item.publisher || '');
    setItemIsbn(item.isbn || '');
    setItemCategoryId(item.categoryId || '');
    setItemClass(item.classVal || '');
    setItemPrice(item.price || '');
    setItemCostPrice(item.costPrice || '');
    setItemStock(item.stock !== undefined ? item.stock : '');
    setShowItemModal(true);
  };

  // Submit Category
  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!checkRateLimit('addCategory', 2000)) {
      alert("Rate limit exceeded. Please wait a moment.");
      return;
    }
    if (!newCategoryName.trim()) return;
    try {
      const added = await dbService.addCategory(newCategoryName.trim());
      if (added) {
        setCategories(prev => {
          const next = [...(prev || []), added].filter(Boolean);
          return next.sort((a, b) => {
            const aName = a.name || '';
            const bName = b.name || '';
            return aName.localeCompare(bName);
          });
        });
        setItemCategoryId(added.id);
      }
      setNewCategoryName('');
      setShowCategoryModal(false);
    } catch (err) {
      console.error("Category creation failed", err);
    }
  };

  // Submit Item
  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!checkRateLimit('saveBook', 2000)) {
      alert("Rate limit exceeded. Please wait a moment before saving again.");
      return;
    }
    if (!itemName || !itemPrice || !itemCostPrice || itemStock === '') {
      alert("Please fill in Name, Sale Price, Cost Price, and Stock level.");
      return;
    }

    const payload = {
      name: itemName,
      author: itemAuthor,
      publisher: itemPublisher,
      isbn: itemIsbn,
      categoryId: itemCategoryId,
      classVal: itemClass,
      price: Number(itemPrice),
      costPrice: Number(itemCostPrice),
      stock: Number(itemStock)
    };

    try {
      if (editingItem) {
        await dbService.updateItem(editingItem.id, payload);
      } else {
        await dbService.addItem(payload);
      }
      setShowItemModal(false);
      loadData();
    } catch (err) {
      console.error("Failed to save book", err);
    }
  };

  // Delete Item
  const handleDeleteItem = async (id) => {
    if (confirm("Are you sure you want to remove this book from inventory?")) {
      try {
        await dbService.deleteItem(id);
        loadData();
      } catch (err) {
        console.error("Failed to delete book", err);
      }
    }
  };

  // --- CSV Import/Export Operations ---

  // 1. Download Sample CSV Template
  const handleDownloadTemplate = () => {
    const csvContent = 
      "Title,Author,Publisher,ISBN,Category,Price,CostPrice,Stock\n" +
      "\"The Great Gatsby\",\"F. Scott Fitzgerald\",\"Scribner\",\"9780743273565\",\"Fiction\",790,500,20\n" +
      "\"Brief History of Time\",\"Stephen Hawking\",\"Bantam Books\",\"9780553380163\",\"Science\",1250,900,10\n" +
      "\"Al-Chemist\",\"Paulo Coelho\",\"HarperOne\",\"9780062315007\",\"Fiction\",850,550,15";
    
    triggerCsvDownload(csvContent, "bookshop_inventory_template.csv");
  };

  // 2. Export Inventory list to CSV
  const handleExportCSV = () => {
    let csv = "ID,Title,Author,Publisher,ISBN,Category,Sale Price,Cost Price,Stock Level\n";
    filteredItems.forEach(item => {
      const cat = categories.find(c => c.id === item.categoryId)?.name || 'Uncategorized';
      csv += `"${item.id}","${item.name.replace(/"/g, '""')}","${(item.author || '').replace(/"/g, '""')}","${(item.publisher || '').replace(/"/g, '""')}","${item.isbn || ''}","${cat}",${item.price},${item.costPrice},${item.stock}\n`;
    });

    triggerCsvDownload(csv, "bookshop_inventory_export.csv");
  };

  const triggerCsvDownload = (content, filename) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 3. Import CSV Parsing Engine
  const handleImportCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target.result;
      const lines = text.split(/\r?\n/);
      if (lines.length <= 1) {
        alert("The uploaded CSV file is empty or missing data rows.");
        return;
      }

      setLoading(true);
      try {
        // Parse header and index mapping
        const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, '').toLowerCase());
        const colMap = {
          title: headers.indexOf('title'),
          author: headers.indexOf('author'),
          publisher: headers.indexOf('publisher'),
          isbn: headers.indexOf('isbn'),
          category: headers.indexOf('category'),
          price: headers.indexOf('price'),
          costprice: headers.indexOf('costprice'),
          stock: headers.indexOf('stock')
        };

        // Validate basic headers
        if (colMap.title === -1 || colMap.price === -1 || colMap.costprice === -1) {
          alert("Invalid CSV format. Header row must include 'Title', 'Price', and 'CostPrice' columns.");
          setLoading(false);
          return;
        }

        // Fetch current state of categories to prevent duplicates
        const currentCats = await dbService.getCategories();
        const catMap = {};
        currentCats.forEach(c => {
          catMap[c.name.toLowerCase()] = c.id;
        });

        let successCount = 0;

        // Loop rows
        for (let i = 1; i < lines.length; i++) {
          const rowText = lines[i].trim();
          if (!rowText) continue;

          // Simple CSV line splitter which respects double quotes
          const columns = [];
          let currentField = '';
          let inQuotes = false;
          for (let cIdx = 0; cIdx < rowText.length; cIdx++) {
            const char = rowText[cIdx];
            if (char === '"') {
              inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
              columns.push(currentField.trim());
              currentField = '';
            } else {
              currentField += char;
            }
          }
          columns.push(currentField.trim());

          // Clean values
          const title = columns[colMap.title]?.replace(/^["']|["']$/g, '');
          if (!title) continue;

          const author = colMap.author !== -1 ? columns[colMap.author]?.replace(/^["']|["']$/g, '') : '';
          const publisher = colMap.publisher !== -1 ? columns[colMap.publisher]?.replace(/^["']|["']$/g, '') : '';
          const isbn = colMap.isbn !== -1 ? columns[colMap.isbn]?.replace(/^["']|["']$/g, '') : '';
          const catName = colMap.category !== -1 ? columns[colMap.category]?.replace(/^["']|["']$/g, '') || 'General' : 'General';
          const price = Number(columns[colMap.price]) || 0;
          const costPrice = Number(columns[colMap.costprice]) || 0;
          const stock = colMap.stock !== -1 ? Number(columns[colMap.stock]) || 0 : 0;

          // Resolve Category ID dynamically
          let catId = '';
          const catNameLower = catName.toLowerCase();
          if (catMap[catNameLower]) {
            catId = catMap[catNameLower];
          } else {
            // Create Category on the fly
            const newCat = await dbService.addCategory(catName);
            catMap[catNameLower] = newCat.id;
            catId = newCat.id;
          }

          // Add book payload to database
          await dbService.addItem({
            name: title,
            author,
            publisher,
            isbn,
            categoryId: catId,
            price,
            costPrice,
            stock
          });
          successCount++;
        }

        alert(`Successfully imported ${successCount} books into inventory!`);
        loadData();
      } catch (err) {
        console.error("CSV Import failed", err);
        alert("An error occurred during CSV parsing. Verify format consistency and try again.");
      } finally {
        setLoading(false);
      }
    };
    reader.readAsText(file);
    // Reset file input
    e.target.value = '';
  };

  const getCategoryName = (id) => {
    if (!categories || !Array.isArray(categories)) return 'Uncategorized';
    const found = categories.find(c => c && c.id === id);
    return found && found.name ? found.name : 'Uncategorized';
  };

  if (loading && items.length === 0) {
    return (
      <div className="page-container" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading Inventory Database...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Title block */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1>Bookshop Inventory</h1>
          <p style={{ color: 'var(--text-muted)' }}>Configure books catalog details and print templates.</p>
        </div>
        
        {permissions.canInventory && (
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            {/* Download Template button */}
            <button className="btn btn-secondary" onClick={handleDownloadTemplate} title="Download CSV Template">
              <Download size={18} />
              <span className="hide-mobile">Template</span>
            </button>

            {/* CSV Import */}
            <label className="btn btn-secondary" style={{ cursor: 'pointer' }} title="Import Books from CSV">
              <FileUp size={18} />
              <span className="hide-mobile">CSV Import</span>
              <input 
                type="file" 
                accept=".csv" 
                style={{ display: 'none' }} 
                onChange={handleImportCSV} 
              />
            </label>

            {/* CSV Export */}
            <button className="btn btn-secondary" onClick={handleExportCSV} title="Export Current List to CSV">
              <FileDown size={18} />
              <span className="hide-mobile">CSV Export</span>
            </button>

            {/* Add Book */}
            <button className="btn btn-primary" onClick={handleOpenAddModal}>
              <Plus size={18} />
              <span>Add New Book</span>
            </button>
          </div>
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
            placeholder="Search by Title, Author, Publisher or ISBN..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <select 
          style={{ width: 'auto', minWidth: '180px' }}
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
        >
          <option value="">All Categories</option>
          {(categories || []).map(c => c && (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {/* Grid Book Table */}
      {filteredItems.length === 0 ? (
        <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <BookOpen size={36} style={{ marginBottom: '12px', opacity: 0.5 }} />
          <h3>No books found matching criteria</h3>
          <p style={{ fontSize: '0.9rem', marginTop: '6px' }}>Clear search query or add a book to catalog.</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="responsive-table">
            <thead>
              <tr>
                <th>Book Details</th>
                <th>Category</th>
                <th>ISBN/Barcode</th>
                <th>Sale Price</th>
                <th>Cost Price</th>
                <th>In Stock</th>
                {permissions.canInventory && <th style={{ textAlign: 'right' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filteredItems.map(item => (
                <tr key={item.id}>
                  <td>
                    <div style={{ fontWeight: 650, fontSize: '0.98rem' }}>{item.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      By {item.author || 'Unknown Author'} | Publisher: {item.publisher || 'Unknown Publisher'}
                      {item.classVal && ` | Class: ${item.classVal}`}
                    </div>
                  </td>
                  <td data-label="Category">
                    <span className="badge badge-neutral">{getCategoryName(item.categoryId)}</span>
                  </td>
                  <td data-label="ISBN" style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{item.isbn || 'N/A'}</td>
                  <td data-label="Sale Price" style={{ fontWeight: 600 }}>Rs. {item.price}</td>
                  <td data-label="Cost Price" style={{ color: 'var(--text-muted)' }}>Rs. {item.costPrice}</td>
                  <td data-label="In Stock">
                    <span className={`badge ${item.stock <= 8 ? 'badge-danger' : item.stock <= 15 ? 'badge-warning' : 'badge-success'}`}>
                      {item.stock} Units
                    </span>
                  </td>
                  {permissions.canInventory && (
                    <td data-label="Actions" style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '8px' }}>
                        <button className="btn-icon" onClick={() => handleOpenEditModal(item)} title="Edit Book">
                          <Edit2 size={16} />
                        </button>
                        <button className="btn-icon" style={{ color: 'var(--danger)' }} onClick={() => handleDeleteItem(item.id)} title="Delete Book">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* --- ADD/EDIT BOOK MODAL --- */}
      {showItemModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '580px' }}>
            <div className="modal-header">
              <h2>{editingItem ? 'Edit Book Details' : 'Add Book to Catalog'}</h2>
              <button className="btn-icon" onClick={() => setShowItemModal(false)}><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveItem}>
              <div className="form-group">
                <label>Book Title *</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  placeholder="e.g. Bang-e-Dara"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Author</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Allama Iqbal"
                    value={itemAuthor}
                    onChange={(e) => setItemAuthor(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Publisher</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Ferozsons"
                    value={itemPublisher}
                    onChange={(e) => setItemPublisher(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Class / Grade</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Class 9, Matric"
                    value={itemClass}
                    onChange={(e) => setItemClass(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>ISBN / Barcode</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. 9789694123456"
                    value={itemIsbn}
                    onChange={(e) => setItemIsbn(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label>Book Category</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <select
                      value={itemCategoryId}
                      onChange={(e) => setItemCategoryId(e.target.value)}
                    >
                      {(categories || []).map(c => c && (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <button 
                      type="button" 
                      className="btn btn-secondary" 
                      style={{ padding: '10px' }}
                      onClick={() => setShowCategoryModal(true)}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Sale Price (Rs.) *</label>
                  <input
                    type="number"
                    className="form-control"
                    required
                    min="0"
                    placeholder="750"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Cost/Purchase Price (Rs.) *</label>
                  <input
                    type="number"
                    className="form-control"
                    required
                    min="0"
                    placeholder="500"
                    value={itemCostPrice}
                    onChange={(e) => setItemCostPrice(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Initial Stock *</label>
                  <input
                    type="number"
                    className="form-control"
                    required
                    min="0"
                    placeholder="25"
                    value={itemStock}
                    onChange={(e) => setItemStock(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowItemModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Book</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD CATEGORY MODAL (SUBMODAL) --- */}
      {showCategoryModal && (
        <div className="modal-overlay" style={{ zIndex: 1100 }}>
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h2>New Category</h2>
              <button className="btn-icon" onClick={() => setShowCategoryModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddCategory}>
              <div className="form-group">
                <label>Category Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  autoFocus
                  placeholder="e.g. Urdu Poetry"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCategoryModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Items;
