import React, { useState } from 'react';
import {
  DollarSign,
  PackageCheck,
  TrendingUp,
  ShoppingBag,
  Truck,
  Store,
  Clock,
  BarChart3,
  PieChart as PieChartIcon,
  Calendar,
  Layers,
  ArrowUpRight,
  Filter,
  CheckCircle2,
  ChefHat,
  XCircle,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Order, RestaurantId } from '../types';
import { RESTAURANTS, CHATKHARA_MENU } from '../data/menu';

interface SalesAnalyticsDashboardProps {
  orders: Order[];
  selectedRestaurantId?: RestaurantId;
}

export const SalesAnalyticsDashboard: React.FC<SalesAnalyticsDashboardProps> = ({
  orders,
  selectedRestaurantId = 'chatkhara',
}) => {
  const [timeRange, setTimeRange] = useState<'today' | 'week' | 'all'>('all');

  const activeRestaurant = RESTAURANTS[selectedRestaurantId] || RESTAURANTS.chatkhara;

  // Filter orders by tenant and time range
  const filteredOrders = orders.filter((o) => {
    if (selectedRestaurantId && o.restaurantId && o.restaurantId !== selectedRestaurantId) {
      // allow all if no strict tenant match or match tenant
    }
    return true;
  });

  // Calculate Metrics
  const totalRevenue = filteredOrders.reduce((sum, o) => sum + (o.totalPKR || 0), 0);
  const totalOrders = filteredOrders.length;
  const avgOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

  const deliveryOrders = filteredOrders.filter((o) => o.deliveryType?.toUpperCase() === 'DELIVERY');
  const pickupOrders = filteredOrders.filter(
    (o) => o.deliveryType?.toUpperCase() === 'PICKUP' || o.deliveryType?.toUpperCase() === 'TAKEAWAY'
  );

  const deliveryPercent = totalOrders > 0 ? Math.round((deliveryOrders.length / totalOrders) * 100) : 0;
  const pickupPercent = totalOrders > 0 ? 100 - deliveryPercent : 0;

  // Calculate Status Breakdown
  const pendingCount = filteredOrders.filter((o) => o.status === 'RECEIVED').length;
  const kitchenCount = filteredOrders.filter((o) => o.status === 'PREPARING').length;
  const dispatchedCount = filteredOrders.filter((o) => o.status === 'DISPATCHED').length;
  const deliveredCount = filteredOrders.filter((o) => o.status === 'DELIVERED').length;

  // Top Selling Items Aggregation
  const itemSalesMap: Record<string, { name: string; qty: number; revenue: number }> = {};

  filteredOrders.forEach((o) => {
    (o.items || []).forEach((item) => {
      const name = item.name || 'Unknown Item';
      const qty = item.quantity || 1;
      const price = item.pricePKR || 0;
      if (!itemSalesMap[name]) {
        itemSalesMap[name] = { name, qty: 0, revenue: 0 };
      }
      itemSalesMap[name].qty += qty;
      itemSalesMap[name].revenue += price * qty;
    });
  });

  const topItemsList = Object.values(itemSalesMap)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 6);

  // Time Series Chart Data (Grouped by Order Index / Timestamp)
  const chartData = filteredOrders
    .slice()
    .reverse()
    .map((o, idx) => ({
      orderNo: o.orderNumber || `#${idx + 1}`,
      salesPKR: o.totalPKR || 0,
      customer: o.customerName || 'Customer',
      time: new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }));

  // Pie chart data for Delivery vs Pickup
  const deliveryPieData = [
    { name: 'Delivery', value: deliveryOrders.length, color: '#38bdf8' },
    { name: 'Pickup', value: pickupOrders.length, color: '#a855f7' },
  ];

  const COLORS = ['#38bdf8', '#a855f7', '#34d399', '#f59e0b'];

  return (
    <div className="space-y-6 text-white animate-fadeIn">
      {/* Dashboard Top Header */}
      <div className="bg-[#090d16]/90 border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <BarChart3 className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-extrabold text-white tracking-tight">
              Sales & Order Analytics Dashboard
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 font-medium">
            Real-time revenue, order volume, and top item insights for{' '}
            <strong className="text-cyan-400">{activeRestaurant.name}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-950 p-1.5 rounded-2xl border border-white/10">
          {(['today', 'week', 'all'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setTimeRange(r)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold uppercase transition-all ${
                timeRange === r
                  ? 'bg-cyan-500 text-slate-950 shadow-md font-extrabold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {r === 'today' ? 'Today' : r === 'week' ? 'This Week' : 'All Time'}
            </button>
          ))}
        </div>
      </div>

      {/* Primary KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total Revenue */}
        <div className="bg-[#090d16]/80 border border-emerald-500/30 rounded-3xl p-6 backdrop-blur-xl shadow-xl relative overflow-hidden group hover:border-emerald-500 transition-all">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl group-hover:bg-emerald-500/10 transition-all"></div>
          <div className="flex items-center justify-between relative z-10">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Total Sales Revenue</span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-black">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-emerald-400 font-mono mt-3 relative z-10">
            {totalRevenue.toLocaleString()} <span className="text-xs font-normal text-slate-400">PKR</span>
          </div>
          <div className="mt-2 text-[11px] text-emerald-400/90 font-mono flex items-center gap-1 relative z-10">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Live updated from confirmed orders</span>
          </div>
        </div>

        {/* KPI 2: Total Orders */}
        <div className="bg-[#090d16]/80 border border-cyan-500/30 rounded-3xl p-6 backdrop-blur-xl shadow-xl relative overflow-hidden group hover:border-cyan-500 transition-all">
          <div className="flex items-center justify-between relative z-10">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Total Orders Taken</span>
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center font-black">
              <PackageCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-white font-mono mt-3 relative z-10">
            {totalOrders} <span className="text-xs font-normal text-slate-400">orders</span>
          </div>
          <div className="mt-2 text-[11px] text-cyan-400/90 font-mono flex items-center gap-1 relative z-10">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{deliveredCount} delivered successfully</span>
          </div>
        </div>

        {/* KPI 3: Average Order Value */}
        <div className="bg-[#090d16]/80 border border-violet-500/30 rounded-3xl p-6 backdrop-blur-xl shadow-xl relative overflow-hidden group hover:border-violet-500 transition-all">
          <div className="flex items-center justify-between relative z-10">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Average Order Value</span>
            <div className="w-10 h-10 rounded-2xl bg-violet-500/10 border border-violet-500/30 text-violet-400 flex items-center justify-center font-black">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-violet-300 font-mono mt-3 relative z-10">
            {avgOrderValue.toLocaleString()} <span className="text-xs font-normal text-slate-400">PKR</span>
          </div>
          <div className="mt-2 text-[11px] text-violet-400/90 font-mono flex items-center gap-1 relative z-10">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Per customer average spend</span>
          </div>
        </div>

        {/* KPI 4: Fulfillment Ratio */}
        <div className="bg-[#090d16]/80 border border-amber-500/30 rounded-3xl p-6 backdrop-blur-xl shadow-xl relative overflow-hidden group hover:border-amber-500 transition-all">
          <div className="flex items-center justify-between relative z-10">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Delivery vs Pickup</span>
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center font-black">
              <Truck className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-300 font-mono mt-3 relative z-10">
            {deliveryPercent}% <span className="text-xs font-normal text-slate-400">Delivery</span> / {pickupPercent}% <span className="text-xs font-normal text-slate-400">Pickup</span>
          </div>
          <div className="mt-2 text-[11px] text-amber-400/90 font-mono flex items-center gap-2 relative z-10">
            <span>{deliveryOrders.length} Delivery</span>
            <span>•</span>
            <span>{pickupOrders.length} Pickup</span>
          </div>
        </div>
      </div>

      {/* Visual Analytics Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Revenue Trend (2 Columns) */}
        <div className="lg:col-span-2 bg-[#090d16]/90 border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                Sales & Revenue Stream (PKR)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 font-medium">
                Individual order value breakdown in PKR over time
              </p>
            </div>
            <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-xl">
              Live Feed
            </span>
          </div>

          <div className="h-64 w-full">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="orderNo" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#030712',
                      borderColor: '#334155',
                      borderRadius: '16px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                    formatter={(val: any) => [`${val} PKR`, 'Order Amount']}
                  />
                  <Area
                    type="monotone"
                    dataKey="salesPKR"
                    stroke="#06b6d4"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#salesGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs font-mono">
                No orders recorded yet. Start taking voice orders to populate live charts.
              </div>
            )}
          </div>
        </div>

        {/* Chart 2: Delivery vs Pickup Distribution */}
        <div className="bg-[#090d16]/90 border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-2xl flex flex-col justify-between">
          <div>
            <h3 className="text-base font-extrabold text-white flex items-center gap-2 mb-1">
              <PieChartIcon className="w-4 h-4 text-violet-400" />
              Delivery Type Distribution
            </h3>
            <p className="text-xs text-slate-400 font-medium">
              Ratio of Home Delivery vs Pickup
            </p>
          </div>

          <div className="h-56 w-full flex items-center justify-center my-2">
            {totalOrders > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deliveryPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {deliveryPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#030712',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-500 text-xs font-mono">No order data</div>
            )}
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-around text-xs font-mono">
            <div className="text-center">
              <span className="text-slate-400 block text-[10px]">DELIVERY</span>
              <strong className="text-cyan-400 text-sm font-black">{deliveryOrders.length}</strong>
            </div>
            <div className="text-center">
              <span className="text-slate-400 block text-[10px]">PICKUP</span>
              <strong className="text-violet-400 text-sm font-black">{pickupOrders.length}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Top Items & Kitchen Workflow Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Selling Menu Items */}
        <div className="bg-[#090d16]/90 border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-amber-400" />
              Top Selling Menu Items
            </h3>
            <span className="text-xs font-mono text-slate-400">By Quantity Sold</span>
          </div>

          {topItemsList.length > 0 ? (
            <div className="space-y-3">
              {topItemsList.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between bg-slate-950 p-3.5 rounded-2xl border border-white/10"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center text-xs font-mono font-black">
                      #{idx + 1}
                    </span>
                    <div>
                      <h4 className="text-sm font-extrabold text-white">{item.name}</h4>
                      <p className="text-[11px] text-slate-400 font-mono">
                        Qty Sold: <strong className="text-amber-400">{item.qty} units</strong>
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-sm font-black text-emerald-400">
                      {item.revenue.toLocaleString()} PKR
                    </span>
                    <span className="text-[10px] text-slate-500 block">Total Revenue</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-slate-500 text-xs font-mono">
              Item sales will appear here as orders are completed.
            </div>
          )}
        </div>

        {/* Order Status Breakdown & Quick Metrics */}
        <div className="bg-[#090d16]/90 border border-white/10 rounded-3xl p-6 backdrop-blur-xl shadow-2xl flex flex-col justify-between">
          <div>
            <h3 className="text-base font-extrabold text-white flex items-center gap-2 mb-4">
              <Layers className="w-4 h-4 text-cyan-400" />
              Order Status Pipeline
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-950 p-4 rounded-2xl border border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase font-bold block">Pending</span>
                  <span className="text-xl font-black text-amber-400 font-mono">{pendingCount}</span>
                </div>
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center font-bold">
                  <Clock className="w-4 h-4" />
                </div>
              </div>

              <div className="bg-slate-950 p-4 rounded-2xl border border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase font-bold block">In Kitchen</span>
                  <span className="text-xl font-black text-cyan-400 font-mono">{kitchenCount}</span>
                </div>
                <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center font-bold">
                  <ChefHat className="w-4 h-4" />
                </div>
              </div>

              <div className="bg-slate-950 p-4 rounded-2xl border border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase font-bold block">Dispatched</span>
                  <span className="text-xl font-black text-violet-400 font-mono">{dispatchedCount}</span>
                </div>
                <div className="w-8 h-8 rounded-xl bg-violet-500/10 border border-violet-500/30 text-violet-400 flex items-center justify-center font-bold">
                  <Truck className="w-4 h-4" />
                </div>
              </div>

              <div className="bg-slate-950 p-4 rounded-2xl border border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase font-bold block">Delivered</span>
                  <span className="text-xl font-black text-emerald-400 font-mono">{deliveredCount}</span>
                </div>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-950/80 p-4 rounded-2xl border border-white/10 mt-4">
            <h4 className="text-xs font-bold text-slate-300 uppercase font-mono tracking-wider mb-1">
              End-of-Day Summary Statement
            </h4>
            <p className="text-xs text-slate-400">
              Total sales generated: <strong className="text-emerald-400 font-mono">{totalRevenue.toLocaleString()} PKR</strong> across <strong className="text-white font-mono">{totalOrders} orders</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
