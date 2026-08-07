import React, { useState } from 'react';
import {
  MapPin,
  PhoneCall,
  Clock,
  PackageCheck,
  Store,
  Search,
  Filter,
  LayoutGrid,
  Table,
  CheckCircle2,
  ChefHat,
  Truck,
  AlertCircle,
  DollarSign,
  Activity,
  Plus,
  X,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import { Order, RestaurantId, OrderItem } from '../types';
import { RESTAURANTS, CHATKHARA_MENU, ALL_RESTAURANTS_MENUS } from '../data/menu';

interface LiveOrderCartProps {
  orders: Order[];
  activeOrderId?: string | null;
  selectedRestaurantId?: RestaurantId;
  onOrderPlaced?: (newOrder: Order) => void;
}

export const LiveOrderCart: React.FC<LiveOrderCartProps> = ({
  orders,
  activeOrderId,
  selectedRestaurantId = 'chatkhara',
  onOrderPlaced,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [localOrders, setLocalOrders] = useState<Order[]>(orders);

  // Manual Order Modal State
  const [isManualModalOpen, setIsManualModalOpen] = useState<boolean>(false);
  const [custName, setCustName] = useState<string>('');
  const [custPhone, setCustPhone] = useState<string>('03001234567');
  const [delType, setDelType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [delAddress, setDelAddress] = useState<string>('');
  const [selectedItems, setSelectedItems] = useState<{ item: any; quantity: number }[]>([]);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState<boolean>(false);

  // Keep local state in sync if parent props change
  React.useEffect(() => {
    setLocalOrders(orders);
  }, [orders]);

  const activeRestaurant = RESTAURANTS[selectedRestaurantId] || RESTAURANTS.chatkhara;
  const currentMenu = ALL_RESTAURANTS_MENUS[selectedRestaurantId] || CHATKHARA_MENU;

  // Filter orders by search & status
  const filteredOrders = localOrders.filter((o) => {
    const matchesSearch =
      o.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.callerId.includes(searchQuery) ||
      o.items.some((i) => i.name.toLowerCase().includes(searchQuery.toLowerCase()));

    const currentStatus = o.status || 'RECEIVED';
    const matchesStatus = statusFilter === 'ALL' || currentStatus.toUpperCase() === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Calculate live KPI metrics
  const totalRevenue = localOrders.reduce((sum, o) => sum + (o.totalPKR || 0), 0);
  const preparingCount = localOrders.filter((o) => o.status === 'PREPARING' || o.status === 'RECEIVED').length;
  const avgOrderVal = localOrders.length > 0 ? Math.round(totalRevenue / localOrders.length) : 0;

  // Handler for reactive status toggle
  const handleUpdateStatus = async (orderId: string, newStatus: Order['status']) => {
    setLocalOrders((prev) =>
      prev.map((ord) => (ord.id === orderId ? { ...ord, status: newStatus } : ord))
    );

    try {
      await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
    } catch (err) {
      console.warn('Could not update order status on server:', err);
    }
  };

  const handleAddItemToManualOrder = (menuItem: any) => {
    setSelectedItems((prev) => {
      const existing = prev.find((i) => i.item.id === menuItem.id);
      if (existing) {
        return prev.map((i) => (i.item.id === menuItem.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { item: menuItem, quantity: 1 }];
    });
  };

  const handleRemoveItemFromManualOrder = (itemId: string) => {
    setSelectedItems((prev) => prev.filter((i) => i.item.id !== itemId));
  };

  const handleManualOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim()) return;
    if (selectedItems.length === 0) return;

    setIsSubmittingOrder(true);

    const formattedItems: OrderItem[] = selectedItems.map((si) => ({
      name: si.item.name,
      quantity: si.quantity,
      pricePKR: si.item.pricePKR,
    }));

    const totalPKR = selectedItems.reduce((sum, si) => sum + si.item.pricePKR * si.quantity, 0);

    const newOrderPayload = {
      restaurantId: selectedRestaurantId,
      restaurantName: activeRestaurant.name,
      customerName: custName,
      callerId: custPhone,
      deliveryType: delType,
      deliveryAddress: delType === 'PICKUP' ? 'PICKUP' : delAddress || 'Branch Address',
      items: formattedItems,
      totalPKR,
      status: 'RECEIVED' as const,
    };

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrderPayload),
      });

      if (res.ok) {
        const createdOrder = await res.json();
        setLocalOrders((prev) => [createdOrder, ...prev]);
        if (onOrderPlaced) onOrderPlaced(createdOrder);

        // Reset form
        setIsManualModalOpen(false);
        setCustName('');
        setDelAddress('');
        setSelectedItems([]);
      }
    } catch (err) {
      console.error('Error creating manual order:', err);
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  return (
    <div className="space-y-6 text-white animate-fadeIn">
      {/* 3D Glass Header KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#090d16]/80 border border-white/10 rounded-2xl p-5 backdrop-blur-xl shadow-xl relative overflow-hidden group hover:border-cyan-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Total Orders</span>
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center font-black">
              <PackageCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-white font-mono mt-2">{localOrders.length}</div>
          <p className="text-[10px] text-cyan-400/80 mt-1 font-mono">Live Tool Call Orders</p>
        </div>

        <div className="bg-[#090d16]/80 border border-white/10 rounded-2xl p-5 backdrop-blur-xl shadow-xl relative overflow-hidden group hover:border-emerald-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Total Revenue</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-black">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-400 font-mono mt-2">{totalRevenue.toLocaleString()} <span className="text-xs font-normal text-slate-400">PKR</span></div>
          <p className="text-[10px] text-emerald-400/80 mt-1 font-mono">Cumulative Sales Volume</p>
        </div>

        <div className="bg-[#090d16]/80 border border-white/10 rounded-2xl p-5 backdrop-blur-xl shadow-xl relative overflow-hidden group hover:border-amber-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Active In-Kitchen</span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center font-black">
              <ChefHat className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-400 font-mono mt-2">{preparingCount}</div>
          <p className="text-[10px] text-amber-400/80 mt-1 font-mono">Kitchen Queue Active</p>
        </div>

        <div className="bg-[#090d16]/80 border border-white/10 rounded-2xl p-5 backdrop-blur-xl shadow-xl relative overflow-hidden group hover:border-violet-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Avg Order Value</span>
            <div className="w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-500/30 text-violet-400 flex items-center justify-center font-black">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-violet-300 font-mono mt-2">{avgOrderVal.toLocaleString()} <span className="text-xs font-normal text-slate-400">PKR</span></div>
          <p className="text-[10px] text-violet-400/80 mt-1 font-mono">Average PKR / Order</p>
        </div>
      </div>

      {/* Control & Search Bar with New Order Action */}
      <div className="bg-[#090d16]/80 border border-white/10 rounded-3xl p-4 backdrop-blur-xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by customer, order #, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-white/10 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <button
            onClick={() => setIsManualModalOpen(true)}
            className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-md flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Create Quick Order</span>
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto custom-scrollbar">
          {['ALL', 'RECEIVED', 'PREPARING', 'DISPATCHED', 'DELIVERED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold tracking-wider transition-all whitespace-nowrap border ${
                statusFilter === st
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-xs'
                  : 'bg-white/5 text-slate-400 border-white/5 hover:bg-white/10'
              }`}
            >
              {st}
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
            title="Structured Data Table"
          >
            <Table className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Orders View Rendering */}
      {filteredOrders.length === 0 ? (
        <div className="bg-[#090d16]/80 border border-white/10 rounded-3xl p-12 text-center flex flex-col items-center justify-center backdrop-blur-xl">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-4">
            <PackageCheck className="w-8 h-8" />
          </div>
          <h3 className="text-base font-extrabold text-white uppercase tracking-wider">No Orders Match Filter</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm">
            Confirmed voice and chat orders automatically stream here in real time. Try adjusting your search query or status filter.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredOrders.map((order) => {
            const isActive = order.id === activeOrderId;
            const rInfo = (order.restaurantId && RESTAURANTS[order.restaurantId as RestaurantId]) || RESTAURANTS.chatkhara;
            const currentStatus = order.status || 'RECEIVED';

            return (
              <div
                key={order.id}
                id={`order-card-${order.id}`}
                className={`bg-[#090d16]/90 border rounded-3xl p-6 transition-all duration-300 relative overflow-hidden flex flex-col justify-between backdrop-blur-xl shadow-2xl ${
                  isActive
                    ? 'border-cyan-400 ring-2 ring-cyan-500/20 scale-[1.01]'
                    : 'border-white/10 hover:border-white/20'
                }`}
              >
                {isActive && (
                  <div className="absolute top-0 right-0 bg-cyan-500 text-slate-950 text-[10px] font-mono font-black uppercase tracking-wider px-3 py-1 rounded-bl-2xl flex items-center gap-1 shadow-md z-10">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-950 animate-ping"></span> Just Confirmed
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-slate-300 bg-white/5 px-3 py-1 rounded-xl border border-white/10">
                      <Store className="w-3.5 h-3.5 text-cyan-400" />
                      {order.restaurantName || rInfo.name}
                    </span>
                    <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      {order.deliveryType}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-500/10 px-2.5 py-0.5 rounded-lg border border-cyan-500/30 inline-block mb-1">
                        {order.orderNumber}
                      </span>
                      <h4 className="text-base font-extrabold text-white flex items-center gap-1.5">
                        {order.customerName}
                      </h4>
                    </div>
                  </div>

                  <div className="text-xs text-slate-300 space-y-1.5 mb-4 pb-3 border-b border-white/10">
                    <div className="flex items-center gap-2">
                      <PhoneCall className="w-3.5 h-3.5 text-cyan-400" />
                      <span className="text-slate-200 font-mono font-semibold">{order.callerId}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                      <span className="text-slate-300">
                        {order.deliveryAddress === 'PICKUP' ? 'Self Pickup at Location' : order.deliveryAddress}
                      </span>
                    </div>
                  </div>

                  {/* Items List */}
                  <div className="space-y-2 mb-4">
                    <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                      ITEMS ORDERED ({order.items.length}):
                    </p>
                    <ul className="space-y-1.5">
                      {order.items.map((item, idx) => (
                        <li key={idx} className="flex items-center justify-between text-xs text-slate-200 bg-slate-950/80 p-2.5 rounded-xl border border-white/10 font-medium">
                          <span>{item.name} <span className="text-slate-400 font-mono">x{item.quantity || 1}</span></span>
                          <span className="font-mono font-bold text-cyan-400">{item.pricePKR} PKR</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Reactive Status Workflow Buttons */}
                  <div className="mb-4 pt-3 border-t border-white/10">
                    <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-2">
                      STATUS WORKFLOW:
                    </p>
                    <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                      {(['RECEIVED', 'PREPARING', 'DISPATCHED', 'DELIVERED'] as Order['status'][]).map((st) => (
                        <button
                          key={st}
                          onClick={() => handleUpdateStatus(order.id, st)}
                          className={`py-1.5 px-1 rounded-xl text-center font-bold transition-all border ${
                            currentStatus === st
                              ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black shadow-md'
                              : 'bg-white/5 text-slate-400 border-white/5 hover:bg-white/10'
                          }`}
                        >
                          {st === 'RECEIVED' ? 'Pending' : st === 'PREPARING' ? 'Kitchen' : st === 'DISPATCHED' ? 'Dispatched' : 'Delivered'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between font-mono">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">TOTAL AMOUNT</span>
                    <span className="text-xl font-extrabold text-emerald-400">
                      {order.totalPKR} PKR
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Structured Table View */
        <div className="bg-[#090d16]/90 border border-white/10 rounded-3xl overflow-hidden backdrop-blur-xl shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider border-b border-white/10 font-bold">
                <tr>
                  <th className="p-4">Order #</th>
                  <th className="p-4">Customer & Phone</th>
                  <th className="p-4">Branch / Tenant</th>
                  <th className="p-4">Ordered Items</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Status Workflow</th>
                  <th className="p-4 text-right">Total PKR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-slate-200">
                {filteredOrders.map((order) => {
                  const currentStatus = order.status || 'RECEIVED';
                  return (
                    <tr key={order.id} className="hover:bg-white/5 transition-colors">
                      <td className="p-4 font-bold text-cyan-400">{order.orderNumber}</td>
                      <td className="p-4">
                        <div className="font-bold text-white font-sans text-sm">{order.customerName}</div>
                        <div className="text-[11px] text-slate-400">{order.callerId}</div>
                      </td>
                      <td className="p-4 text-slate-300">{order.restaurantName || 'OmniConnect Tenant'}</td>
                      <td className="p-4 text-slate-300 max-w-xs truncate">
                        {order.items.map((i) => `${i.name} (x${i.quantity || 1})`).join(', ')}
                      </td>
                      <td className="p-4">
                        <span className="bg-white/5 text-slate-300 border border-white/10 px-2 py-0.5 rounded text-[10px] font-bold uppercase">
                          {order.deliveryType}
                        </span>
                      </td>
                      <td className="p-4">
                        <select
                          value={currentStatus}
                          onChange={(e) => handleUpdateStatus(order.id, e.target.value as Order['status'])}
                          className="bg-slate-950 border border-white/20 rounded-xl px-2.5 py-1 text-xs font-bold text-cyan-300 focus:outline-none focus:border-cyan-400 cursor-pointer"
                        >
                          <option value="RECEIVED">Pending / Received</option>
                          <option value="PREPARING">In Kitchen</option>
                          <option value="DISPATCHED">Dispatched</option>
                          <option value="DELIVERED">Delivered</option>
                        </select>
                      </td>
                      <td className="p-4 text-right font-extrabold text-emerald-400 text-sm">
                        {order.totalPKR} PKR
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Quick Order Modal */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#090d16] border border-white/20 rounded-3xl max-w-xl w-full p-6 shadow-2xl relative space-y-5 animate-scaleUp max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 font-bold">
                  <Plus className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-white">Manual Quick Order Entry</h3>
                  <p className="text-xs text-slate-400">Add an order directly into the management system</p>
                </div>
              </div>
              <button
                onClick={() => setIsManualModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-xl bg-white/5 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleManualOrderSubmit} className="space-y-4 text-xs font-mono">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">Customer Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Farhan Iqbal"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">Phone Number</label>
                  <input
                    type="text"
                    placeholder="03001234567"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">Type</label>
                  <select
                    value={delType}
                    onChange={(e) => setDelType(e.target.value as any)}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-cyan-400 focus:outline-none cursor-pointer"
                  >
                    <option value="DELIVERY">Home Delivery</option>
                    <option value="PICKUP">Takeaway / Pickup</option>
                  </select>
                </div>

                {delType === 'DELIVERY' && (
                  <div>
                    <label className="text-slate-300 font-bold block mb-1">Delivery Address</label>
                    <input
                      type="text"
                      placeholder="e.g. House 12, Gulberg 3"
                      value={delAddress}
                      onChange={(e) => setDelAddress(e.target.value)}
                      className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Select Items from Catalog */}
              <div>
                <label className="text-slate-300 font-bold block mb-2">Select Items from Menu:</label>
                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 bg-slate-950 rounded-xl border border-white/10">
                  {currentMenu.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => handleAddItemToManualOrder(item)}
                      className="p-2 rounded-xl bg-white/5 hover:bg-cyan-500/20 border border-white/5 hover:border-cyan-500/40 text-left transition-all flex items-center justify-between"
                    >
                      <span className="truncate text-slate-200 font-sans font-bold">{item.name}</span>
                      <span className="text-cyan-400 font-mono text-[10px] shrink-0">{item.pricePKR} PKR</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Items summary */}
              {selectedItems.length > 0 && (
                <div className="space-y-1 bg-slate-950 p-3 rounded-xl border border-white/10">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">
                    Selected Order Basket ({selectedItems.length}):
                  </span>
                  {selectedItems.map((si) => (
                    <div key={si.item.id} className="flex items-center justify-between text-xs py-1 text-slate-200 border-b border-white/5 last:border-0">
                      <span>{si.item.name} x{si.quantity}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-400 font-mono font-bold">{si.item.pricePKR * si.quantity} PKR</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItemFromManualOrder(si.item.id)}
                          className="text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <div className="pt-2 border-t border-white/10 flex justify-between font-bold text-sm">
                    <span>Total Amount:</span>
                    <span className="text-emerald-400 font-mono">
                      {selectedItems.reduce((sum, si) => sum + si.item.pricePKR * si.quantity, 0)} PKR
                    </span>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingOrder || selectedItems.length === 0}
                  className="px-5 py-2 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-extrabold rounded-xl transition-all shadow-md"
                >
                  {isSubmittingOrder ? 'Saving Order...' : 'Confirm & Save Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
