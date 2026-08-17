export type RestaurantId = string;

export interface RestaurantInfo {
  id: RestaurantId;
  name: string;
  nameUrdu: string;
  tagline: string;
  cuisine?: string;
  accentHex: string;
  badgeBg?: string;
  badgeText?: string;
  badgeBorder?: string;
  badgeColor?: string;
  categories: string[];
  // Per-Agent WhatsApp Business API Config
  whatsappPhoneNumberId?: string;
  whatsappBusinessAccountId?: string;
  whatsappAccessToken?: string;
  whatsappVerifyToken?: string;
  promptRules?: string;
  alias?: string;
  metaConfig?: any;
}

export interface MenuItem {
  id: string;
  restaurantId: RestaurantId;
  name: string;
  nameUrdu: string;
  pricePKR: number;
  category: string;
  description: string;
  descriptionUrdu?: string;
  available?: boolean;
  isAvailable?: boolean;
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
  restaurantId?: RestaurantId;
  restaurantName?: string;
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
  isFinal?: boolean;
}

export interface TokenMetrics {
  systemTokens?: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUSD?: number;
  estimatedCostPKR?: number;
}

export interface CallLog {
  id: string;
  callerId: string;

  organizationId?: string;
  agentId?: string;
  revisionId?: string;
  deploymentId?: string;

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

export interface BpoAuditLog {
  id: string;
  timestamp: string;
  callerId: string;
  eventType: string;
  latencyMs: number;
  details: Record<string, any>;
}

export interface BpoCampaign {
  id: string;
  name: string;
  tenant: string;
  status: string;
  sipURI: string;
  defaultAgent: string;
}

export type UserRole = 'ADMIN' | 'CUSTOMER';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  organization: string;
  phone: string;
  industry?: string;
  createdAt: string;
}

export interface AgentBooking {
  id: string;
  userId: string;
  userEmail: string;
  organization: string;
  agentId: RestaurantId;
  agentName: string;
  status: 'ACTIVE' | 'PENDING' | 'CANCELLED';
  bookedAt: string;
  metaPhoneNumberId?: string;
  voiceProfile?: string;
}

export type SubscriptionTier = 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
export type AccountStatus = 'ACTIVE' | 'PAST_DUE' | 'SUSPENDED';
export type PaymentGateway = 'STRIPE' | 'JAZZCASH' | 'EASYPAISA';

export interface SubscriptionUsage {
  voiceMinutesUsed: number;
  voiceMinutesLimit: number;
  whatsappMessagesUsed: number;
  whatsappMessagesLimit: number;
  ordersProcessed: number;
  ordersProcessedLimit: number;
  usagePercentage: number;
  softLimitWarning: boolean;
  hardLimitReached: boolean;
}

export interface TenantSubscription {
  tenantId: string;
  tenantName: string;
  planTier: SubscriptionTier;
  accountStatus: AccountStatus;
  monthlyFeePKR: number;
  renewalDate: string;
  paymentGateway: PaymentGateway;
  usage: SubscriptionUsage;
}
