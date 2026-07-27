export interface MenuItem {
  id: string;
  name: string;
  nameUrdu: string;
  pricePKR: number;
  category: 'Breakfast' | 'Appetizers & Starters' | 'Tawa Special & BBQ' | 'Handi & Karahi' | 'Chinese' | 'Tandoor, Salads & Raita';
  description: string;
  descriptionUrdu: string;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  quantity: number;
  pricePKR: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  callerId: string;
  customerName: string;
  items: OrderItem[];
  totalPKR: number;
  deliveryType: 'DELIVERY' | 'PICKUP';
  deliveryAddress: string;
  status: 'RECEIVED' | 'PREPARING' | 'DISPATCHED' | 'DELIVERED';
  createdAt: string;
  source: 'VOICE_AGENT' | 'MANUAL';
}

export interface TranscriptEntry {
  id: string;
  speaker: string; // 'FATIMA' | 'MARIAM' | 'ARIBA' | 'RABIA' | 'CUSTOMER'
  text: string;
  timestamp: string;
}

export interface TokenMetrics {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface CallLog {
  id: string;
  callerId: string;
  agentId?: string;
  agentName?: string;
  voiceName?: string;
  startTime: string;
  endTime?: string;
  durationSeconds?: number;
  transcript: TranscriptEntry[];
  tokenMetrics?: TokenMetrics;
  orderId?: string;
  status: 'ACTIVE' | 'COMPLETED' | 'DISCONNECTED';
}

export interface SystemHealth {
  status: 'ok';
  database: 'mongodb' | 'fallback_local_store';
  geminiKeyConfigured: boolean;
  activeCalls: number;
  totalOrders: number;
}
