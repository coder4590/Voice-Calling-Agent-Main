import { MongoClient, Db, Collection } from 'mongodb';
import fs from 'fs';
import path from 'path';
import { Order, CallLog } from '../types';

let db: Db | null = null;
let mongoConnected = false;

// Local JSON File Fallback Store paths
const DATA_DIR = path.join(process.cwd(), 'data');
const CALL_LOGS_FILE = path.join(DATA_DIR, 'call_logs.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

// In-memory arrays backed by local JSON file persistence
let memoryOrders: Order[] = [];
let memoryCallLogs: CallLog[] = [];

// Helper to ensure data directory exists
function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch (err) {
    console.error('[LOCAL LOGGING] Failed to create data directory:', err);
  }
}

// Helper to load stored logs from local JSON file
function loadLocalData() {
  ensureDataDir();
  try {
    if (fs.existsSync(CALL_LOGS_FILE)) {
      const data = fs.readFileSync(CALL_LOGS_FILE, 'utf-8');
      memoryCallLogs = JSON.parse(data);
      console.log(`[LOCAL LOGGING] Loaded ${memoryCallLogs.length} call logs from local store (${CALL_LOGS_FILE}).`);
    }
  } catch (err) {
    console.warn('[LOCAL LOGGING] Could not read local call logs file, starting fresh:', err);
    memoryCallLogs = [];
  }

  try {
    if (fs.existsSync(ORDERS_FILE)) {
      const data = fs.readFileSync(ORDERS_FILE, 'utf-8');
      memoryOrders = JSON.parse(data);
      console.log(`[LOCAL LOGGING] Loaded ${memoryOrders.length} orders from local store (${ORDERS_FILE}).`);
    }
  } catch (err) {
    console.warn('[LOCAL LOGGING] Could not read local orders file, starting fresh:', err);
    memoryOrders = [];
  }
}

// Helper to write call logs to local file
function persistLocalCallLogs() {
  ensureDataDir();
  try {
    fs.writeFileSync(CALL_LOGS_FILE, JSON.stringify(memoryCallLogs, null, 2), 'utf-8');
  } catch (err) {
    console.error('[LOCAL LOGGING] Error writing call logs to local file:', err);
  }
}

// Helper to write orders to local file
function persistLocalOrders() {
  ensureDataDir();
  try {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(memoryOrders, null, 2), 'utf-8');
  } catch (err) {
    console.error('[LOCAL LOGGING] Error writing orders to local file:', err);
  }
}

export async function initDatabase(): Promise<boolean> {
  // Always load local file fallback state first
  loadLocalData();

  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
  
  try {
    // Validate URI structure basic check
    if (!uri || (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://'))) {
      throw new Error(`Invalid MONGODB_URI format: "${uri}"`);
    }

    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 2000,
      connectTimeoutMS: 2000,
    });
    await client.connect();
    db = client.db('nom_nosh_db');
    mongoConnected = true;
    console.log('[LOGGING SYSTEM] Connected to MongoDB at', uri);
    return true;
  } catch (err: any) {
    mongoConnected = false;
    console.warn(`[LOGGING SYSTEM] MongoDB unreachable (${err.message || 'connection timeout'}).`);
    console.log(`[LOGGING SYSTEM] Seamlessly using local JSON file store fallback (${CALL_LOGS_FILE}).`);
    return false;
  }
}

export function isMongoConnected(): boolean {
  return mongoConnected;
}

export async function saveOrder(order: Order): Promise<Order> {
  // Update local memory and file store
  const existingIndex = memoryOrders.findIndex(o => o.id === order.id);
  if (existingIndex >= 0) {
    memoryOrders[existingIndex] = order;
  } else {
    memoryOrders.unshift(order);
  }
  persistLocalOrders();

  // If online MongoDB is available, sync to MongoDB
  if (mongoConnected && db) {
    try {
      const collection: Collection<Order> = db.collection('orders');
      await collection.updateOne(
        { id: order.id },
        { $set: order },
        { upsert: true }
      );
    } catch (err) {
      console.warn('[LOGGING SYSTEM] MongoDB save failed, order safely saved to local fallback:', err);
    }
  }

  return order;
}

export async function getOrders(): Promise<Order[]> {
  if (mongoConnected && db) {
    try {
      const collection: Collection<Order> = db.collection('orders');
      const docs = await collection.find({}).sort({ createdAt: -1 }).toArray();
      return docs as unknown as Order[];
    } catch (err) {
      console.warn('[LOGGING SYSTEM] Error fetching orders from MongoDB, using local fallback store:', err);
    }
  }
  return [...memoryOrders];
}

export async function getOrderById(id: string): Promise<Order | null> {
  if (mongoConnected && db) {
    try {
      const collection: Collection<Order> = db.collection('orders');
      const doc = await collection.findOne({ id });
      if (doc) return doc as unknown as Order;
    } catch (err) {
      console.warn('[LOGGING SYSTEM] Error fetching order by ID from MongoDB:', err);
    }
  }
  return memoryOrders.find(o => o.id === id) || null;
}

export async function saveCallLog(callLog: CallLog): Promise<CallLog> {
  // Always update local memory and file store first
  const index = memoryCallLogs.findIndex(c => c.id === callLog.id);
  if (index >= 0) {
    memoryCallLogs[index] = callLog;
  } else {
    memoryCallLogs.unshift(callLog);
  }
  persistLocalCallLogs();

  // Sync to MongoDB if connected
  if (mongoConnected && db) {
    try {
      const collection: Collection<CallLog> = db.collection('call_logs');
      await collection.updateOne(
        { id: callLog.id },
        { $set: callLog },
        { upsert: true }
      );
    } catch (err) {
      console.warn('[LOGGING SYSTEM] MongoDB save CallLog failed, transcript & metrics safely saved to local file store:', err);
    }
  }

  console.log(`[LOGGING SYSTEM] Call log saved! ID: ${callLog.id}, Agent: ${callLog.agentName || 'Fatima'}, Duration: ${callLog.durationSeconds || 0}s, Tokens: ${callLog.tokenMetrics?.totalTokens || 0}`);
  return callLog;
}

export async function getCallLogs(
  organizationId?: string
): Promise<CallLog[]> {
  if (mongoConnected && db) {
    try {
      const collection: Collection<CallLog> =
        db.collection('call_logs');

      const query = organizationId
        ? { organizationId }
        : {};

      const docs = await collection
        .find(query)
        .sort({ startTime: -1 })
        .toArray();

      return docs as unknown as CallLog[];
    } catch (err) {
      console.warn(
        '[LOGGING SYSTEM] Error fetching call logs from MongoDB, using local fallback store:',
        err
      );
    }
  }

  const calls = [...memoryCallLogs];

  if (!organizationId) {
    return calls;
  }

  return calls.filter(
    (call) =>
      call.organizationId === organizationId
  );
}
