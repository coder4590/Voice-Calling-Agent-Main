import React, { useState } from 'react';
import { ALL_RESTAURANTS_MENUS, RESTAURANTS } from '../data/menu';
import { RestaurantId, MenuItem } from '../types';
import { ShoppingBag, Sparkles, Plus, Search, Filter, LayoutGrid, Table, CheckCircle2, XCircle, Edit, DollarSign, Store, Tag } from 'lucide-react';

interface MenuGridProps {
  selectedRestaurantId?: RestaurantId;
}

export const MenuGrid: React.FC<MenuGridProps> = ({ selectedRestaurantId = 'chatkhara' }) => {
  const activeRestaurant = RESTAURANTS[selectedRestaurantId] || RESTAURANTS.chatkhara;
  const initialMenuList = ALL_RESTAURANTS_MENUS[selectedRestaurantId] || ALL_RESTAURANTS_MENUS.chatkhara || [];

  const [menuItems, setMenuItems] = useState<MenuItem[]>(initialMenuList);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState<boolean>(false);

  // New Item Form State
  const [newItemName, setNewItemName] = useState<string>('');
  const [newItemUrdu, setNewItemUrdu] = useState<string>('');
  const [newItemPrice, setNewItemPrice] = useState<number>(1200);
  const [newItemCategory, setNewItemCategory] = useState<string>(activeRestaurant.categories[0] || 'Main Course');
  const [newItemDesc, setNewItemDesc] = useState<string>('');

  // Sync menu items if selected restaurant changes
  React.useEffect(() => {
    setMenuItems(ALL_RESTAURANTS_MENUS[selectedRestaurantId] || ALL_RESTAURANTS_MENUS.chatkhara || []);
  }, [selectedRestaurantId]);

  // Reactive Availability Toggle
  const handleToggleAvailability = async (itemId: string, currentAvailable: boolean = true) => {
    const updatedStatus = !currentAvailable;
    setMenuItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, available: updatedStatus } : item))
    );

    try {
      await fetch(`/api/menu/${itemId}/availability`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ available: updatedStatus, restaurantId: selectedRestaurantId }),
      });
    } catch (err) {
      console.warn('Could not sync item availability with server:', err);
    }
  };

  // Add Item to Inventory
  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    const newItem: MenuItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      restaurantId: selectedRestaurantId,
      name: newItemName.trim(),
      nameUrdu: newItemUrdu.trim() || newItemName.trim(),
      pricePKR: Number(newItemPrice) || 500,
      category: newItemCategory || 'General',
      description: newItemDesc.trim() || 'Custom item added to inventory',
      descriptionUrdu: newItemUrdu.trim() || newItemName.trim(),
      available: true,
    };

    setMenuItems((prev) => [newItem, ...prev]);

    try {
      await fetch('/api/menu/item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: newItem, restaurantId: selectedRestaurantId }),
      });
    } catch (err) {
      console.warn('Could not post new item to server inventory:', err);
    }

    setNewItemName('');
    setNewItemUrdu('');
    setNewItemPrice(1200);
    setNewItemDesc('');
    setIsAddItemModalOpen(false);
  };

  // Extract unique categories
  const categoriesList = ['ALL', ...Array.from(new Set(menuItems.map((item) => item.category)))];

  // Filter menu items
  const filteredItems = menuItems.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.nameUrdu.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = selectedCategory === 'ALL' || item.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6 text-white animate-fadeIn">
      {/* 3D Glass Knowledge Base Banner */}
      <div className="bg-[#090d16]/80 border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-2xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0 font-bold">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h3 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
              <span>{activeRestaurant.name} Knowledge Base & Inventory</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-mono font-bold px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                ACTIVE
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              The AI Voice Agent ingests this exact inventory structure to answer pricing, availability, and item queries in natural Roman Urdu.
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsAddItemModalOpen(true)}
          className="px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:brightness-110 text-white font-black text-xs shadow-lg transition-all flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Item to Inventory</span>
        </button>
      </div>

      {/* Controls Bar */}
      <div className="bg-[#090d16]/80 border border-white/10 rounded-3xl p-4 backdrop-blur-xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search menu or service items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-950 border border-white/10 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto custom-scrollbar">
          {categoriesList.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold tracking-wider transition-all whitespace-nowrap border ${
                selectedCategory === cat
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-xs'
                  : 'bg-white/5 text-slate-400 border-white/5 hover:bg-white/10'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* View Switch */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-2xl border border-white/10 shrink-0">
          <button
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-xl transition-all ${viewMode === 'grid' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400 hover:text-white'}`}
            title="3D Card Grid View"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`p-2 rounded-xl transition-all ${viewMode === 'table' ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400 hover:text-white'}`}
            title="Structured Inventory Table"
          >
            <Table className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inventory Rendering */}
      {filteredItems.length === 0 ? (
        <div className="bg-[#090d16]/80 border border-white/10 rounded-3xl p-12 text-center flex flex-col items-center justify-center backdrop-blur-xl">
          <ShoppingBag className="w-12 h-12 text-slate-600 mb-3" />
          <h3 className="text-base font-extrabold text-white uppercase tracking-wider">No Items Found</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm">
            No inventory items match the current category or search filter.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item) => {
            const isAvailable = item.available !== false;

            return (
              <div
                key={item.id}
                id={`menu-card-${item.id}`}
                className="bg-[#090d16]/90 border border-white/10 hover:border-cyan-500/40 rounded-3xl p-6 transition-all duration-300 flex flex-col justify-between group backdrop-blur-xl shadow-2xl relative"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <span className="text-[10px] font-mono font-bold tracking-widest text-cyan-300 uppercase px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 inline-block mb-2">
                        {item.category}
                      </span>
                      <h4 className="text-base font-extrabold text-white group-hover:text-cyan-400 transition-colors">
                        {item.name}
                      </h4>
                    </div>
                    <span className="text-right text-base font-extrabold font-mono text-cyan-300 shrink-0 bg-slate-950 px-3 py-1 rounded-xl border border-white/10">
                      {item.pricePKR} <span className="text-xs font-normal text-slate-400">PKR</span>
                    </span>
                  </div>

                  {/* Urdu Title */}
                  <p className="text-sm font-bold text-amber-300 dir-rtl font-serif mb-2 text-right">
                    {item.nameUrdu}
                  </p>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between">
                  {/* Reactive Stock Toggle Switch */}
                  <button
                    onClick={() => handleToggleAvailability(item.id, isAvailable)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
                      isAvailable
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-400 border-rose-500/40 hover:bg-rose-500/30'
                    }`}
                  >
                    {isAvailable ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    <span>{isAvailable ? 'In Stock' : 'Out of Stock'}</span>
                  </button>

                  <span className="text-[11px] text-slate-400 font-serif dir-rtl text-right">
                    {item.descriptionUrdu}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Structured Data Table View */
        <div className="bg-[#090d16]/90 border border-white/10 rounded-3xl overflow-hidden backdrop-blur-xl shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider border-b border-white/10 font-bold">
                <tr>
                  <th className="p-4">Item Name & Urdu</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Description</th>
                  <th className="p-4">Stock Status</th>
                  <th className="p-4 text-right">Price (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-slate-200">
                {filteredItems.map((item) => {
                  const isAvailable = item.available !== false;
                  return (
                    <tr key={item.id} className="hover:bg-white/5 transition-colors">
                      <td className="p-4">
                        <div className="font-extrabold text-white font-sans text-sm">{item.name}</div>
                        <div className="text-xs font-serif text-amber-300 dir-rtl">{item.nameUrdu}</div>
                      </td>
                      <td className="p-4">
                        <span className="bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 px-2.5 py-1 rounded-lg text-[10px] font-bold">
                          {item.category}
                        </span>
                      </td>
                      <td className="p-4 text-slate-300 max-w-xs truncate">{item.description}</td>
                      <td className="p-4">
                        <button
                          onClick={() => handleToggleAvailability(item.id, isAvailable)}
                          className={`px-3 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 border transition-all cursor-pointer ${
                            isAvailable
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                              : 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                          }`}
                        >
                          {isAvailable ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          <span>{isAvailable ? 'In Stock' : 'Out of Stock'}</span>
                        </button>
                      </td>
                      <td className="p-4 text-right font-extrabold text-cyan-300 text-sm">
                        {item.pricePKR} PKR
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add New Item Modal */}
      {isAddItemModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#030712]/80 backdrop-blur-xl flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-[#090d16] border border-white/10 rounded-3xl p-8 max-w-md w-full text-white shadow-2xl">
            <h3 className="text-lg font-extrabold text-white mb-1 flex items-center gap-2">
              <Plus className="w-5 h-5 text-cyan-400" />
              <span>Add Item to {activeRestaurant.name}</span>
            </h3>
            <p className="text-xs text-slate-400 mb-6">
              New items instantly update the AI Agent's speech knowledge base.
            </p>

            <form onSubmit={handleAddItem} className="space-y-4 text-xs font-mono">
              <div className="space-y-1">
                <label className="text-slate-300 font-bold uppercase">Item Name (English):</label>
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="e.g. Special Mutton Karahi Full"
                  className="w-full bg-slate-950 border border-white/10 rounded-2xl p-3 text-white focus:outline-none focus:border-cyan-400 font-sans"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-300 font-bold uppercase">Item Name in Urdu:</label>
                <input
                  type="text"
                  value={newItemUrdu}
                  onChange={(e) => setNewItemUrdu(e.target.value)}
                  placeholder="e.g. اسپیشل مٹن کڑاہی"
                  className="w-full bg-slate-950 border border-white/10 rounded-2xl p-3 text-white font-serif dir-rtl focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-slate-300 font-bold uppercase">Price (PKR):</label>
                  <input
                    type="number"
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-white/10 rounded-2xl p-3 text-white focus:outline-none focus:border-cyan-400"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-300 font-bold uppercase">Category:</label>
                  <input
                    type="text"
                    value={newItemCategory}
                    onChange={(e) => setNewItemCategory(e.target.value)}
                    placeholder="e.g. Karahi & BBQ"
                    className="w-full bg-slate-950 border border-white/10 rounded-2xl p-3 text-white focus:outline-none focus:border-cyan-400 font-sans"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-slate-300 font-bold uppercase">Description:</label>
                <textarea
                  rows={2}
                  value={newItemDesc}
                  onChange={(e) => setNewItemDesc(e.target.value)}
                  placeholder="Item details, portion size, ingredients..."
                  className="w-full bg-slate-950 border border-white/10 rounded-2xl p-3 text-white focus:outline-none focus:border-cyan-400 font-sans"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsAddItemModalOpen(false)}
                  className="px-5 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-400 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black shadow-md transition-all"
                >
                  Save Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
