import fs from 'fs';
import path from 'path';
import { UserProfile, AgentBooking, RestaurantId } from '../types.js';

const DATA_DIR = path.join(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const BOOKINGS_FILE = path.join(DATA_DIR, 'bookings.json');

let usersStore: UserProfile[] = [];
let bookingsStore: AgentBooking[] = [];

function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch (err) {
    console.error('[AUTH STORE] Failed to create data directory:', err);
  }
}

export function initAuthDatabase() {
  ensureDataDir();

  // Load Users
  try {
    if (fs.existsSync(USERS_FILE)) {
      const data = fs.readFileSync(USERS_FILE, 'utf-8');
      usersStore = JSON.parse(data);
      console.log(`[AUTH STORE] Loaded ${usersStore.length} users from persistent file store (${USERS_FILE}).`);
    } else {
      // Seed default accounts
      usersStore = [
        {
          id: 'usr_admin_001',
          name: 'Enterprise System Admin',
          email: 'admin@platform.com',
          password: 'admin123',
          role: 'ADMIN',
          organization: 'SaaS Platform Ops',
          phone: '+92 300 0000000',
          industry: 'Enterprise SaaS',
          createdAt: new Date().toISOString(),
        },
        {
          id: 'usr_customer_001',
          name: 'Farhan Iqbal (Client)',
          email: 'client@chatkhara.com',
          password: 'client123',
          role: 'CUSTOMER',
          organization: 'Chatkhara House Ltd',
          phone: '+92 300 1234567',
          industry: 'Food & Hospitality',
          createdAt: new Date().toISOString(),
        },
      ];
      persistUsers();
    }
  } catch (err) {
    console.error('[AUTH STORE] Error loading users file:', err);
  }

  // Load Bookings
  try {
    if (fs.existsSync(BOOKINGS_FILE)) {
      const data = fs.readFileSync(BOOKINGS_FILE, 'utf-8');
      bookingsStore = JSON.parse(data);
      console.log(`[AUTH STORE] Loaded ${bookingsStore.length} agent bookings from store (${BOOKINGS_FILE}).`);
    } else {
      // Seed default booking for demo customer
      bookingsStore = [
        {
          id: 'bk_chatkhara_001',
          userId: 'usr_customer_001',
          userEmail: 'client@chatkhara.com',
          organization: 'Chatkhara House Ltd',
          agentId: 'chatkhara',
          agentName: 'Restaurant Order Taking Agent',
          status: 'ACTIVE',
          bookedAt: new Date().toISOString(),
          metaPhoneNumberId: '109283748291038',
          voiceProfile: 'fatima',
        },
      ];
      persistBookings();
    }
  } catch (err) {
    console.error('[AUTH STORE] Error loading bookings file:', err);
  }
}

function persistUsers() {
  ensureDataDir();
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(usersStore, null, 2), 'utf-8');
  } catch (err) {
    console.error('[AUTH STORE] Error saving users to disk:', err);
  }
}

function persistBookings() {
  ensureDataDir();
  try {
    fs.writeFileSync(BOOKINGS_FILE, JSON.stringify(bookingsStore, null, 2), 'utf-8');
  } catch (err) {
    console.error('[AUTH STORE] Error saving bookings to disk:', err);
  }
}

// User methods
export function findUserByEmail(email: string): UserProfile | undefined {
  return usersStore.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

export function findUserById(id: string): UserProfile | undefined {
  return usersStore.find((u) => u.id === id);
}

export function getAllUsers(): UserProfile[] {
  // Strip passwords
  return usersStore.map(({ password, ...rest }) => rest as UserProfile);
}

export function createUser(userData: {
  name: string;
  email: string;
  password?: string;
  role: 'ADMIN' | 'CUSTOMER';
  organization: string;
  phone: string;
  industry?: string;
}): UserProfile {
  const existing = findUserByEmail(userData.email);
  if (existing) {
    throw new Error('User with this email address already exists. Please Sign In.');
  }

  const newUser: UserProfile = {
    id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    name: userData.name,
    email: userData.email,
    password: userData.password || 'password123',
    role: userData.role,
    organization: userData.organization,
    phone: userData.phone,
    industry: userData.industry || 'General Business',
    createdAt: new Date().toISOString(),
  };

  usersStore.push(newUser);
  persistUsers();

  const { password, ...safeUser } = newUser;
  return safeUser as UserProfile;
}

// Booking methods
export function getBookingsForUser(userId: string): AgentBooking[] {
  return bookingsStore.filter((b) => b.userId === userId);
}

export function getAllBookings(): AgentBooking[] {
  return bookingsStore;
}

export function isAgentBookedByUser(userId: string, agentId: RestaurantId): boolean {
  return bookingsStore.some(
    (b) => b.userId === userId && b.agentId === agentId && b.status === 'ACTIVE'
  );
}

export function createBooking(data: {
  userId: string;
  userEmail: string;
  organization: string;
  agentId: RestaurantId;
  agentName: string;
  metaPhoneNumberId?: string;
  voiceProfile?: string;
}): AgentBooking {
  const existing = bookingsStore.find(
    (b) => b.userId === data.userId && b.agentId === data.agentId && b.status === 'ACTIVE'
  );

  if (existing) {
    return existing;
  }

  const newBooking: AgentBooking = {
    id: `bk_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    userId: data.userId,
    userEmail: data.userEmail,
    organization: data.organization,
    agentId: data.agentId,
    agentName: data.agentName,
    status: 'ACTIVE',
    bookedAt: new Date().toISOString(),
    metaPhoneNumberId: data.metaPhoneNumberId || '109283748291038',
    voiceProfile: data.voiceProfile || 'fatima',
  };

  bookingsStore.push(newBooking);
  persistBookings();
  return newBooking;
}
