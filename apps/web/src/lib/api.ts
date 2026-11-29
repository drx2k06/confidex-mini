import axios from 'axios';

export const API_BASE = (import.meta.env.VITE_API_BASE || 'http://localhost:8000/api').replace(/\/+$/, '');
export const WS_BASE = (import.meta.env.VITE_WS_BASE || 'ws://localhost:8000/ws/security-events').replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('confidex_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for session expiration
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.includes('/login')) {
      // Clear token if invalid/expired
      localStorage.removeItem('confidex_token');
      localStorage.removeItem('confidex_user');
    }
    return Promise.reject(error);
  }
);

// ---- API Service methods ----
export const api = {
  // Auth
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const res = await apiClient.post<AuthResponse>('/auth/login', { email, password });
    return res.data;
  },
  register: async (data: RegisterRequest): Promise<AuthResponse> => {
    const res = await apiClient.post<AuthResponse>('/auth/register', data);
    return res.data;
  },
  me: async (): Promise<UserRow> => {
    const res = await apiClient.get<UserRow>('/auth/me');
    return res.data;
  },
  logout: async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('confidex_token');
      localStorage.removeItem('confidex_user');
    }
  },

  // Analytics & Dashboard
  overview: async (): Promise<Overview> => {
    const res = await apiClient.get<Overview>('/analytics/overview');
    return res.data;
  },
  riskDistribution: async (): Promise<Record<string, number>> => {
    const res = await apiClient.get<Record<string, number>>('/analytics/risk');
    return res.data;
  },
  charts: async (): Promise<ChartsData> => {
    const res = await apiClient.get<ChartsData>('/analytics/charts');
    return res.data;
  },

  // Incidents
  incidents: async (status?: string, severity?: string): Promise<Incident[]> => {
    const params = new URLSearchParams();
    if (status && status !== 'ALL') params.append('status', status);
    if (severity && severity !== 'ALL') params.append('severity', severity);
    const res = await apiClient.get<Incident[]>(`/incidents?${params.toString()}`);
    return res.data;
  },
  incident: async (id: string): Promise<IncidentDetail> => {
    const res = await apiClient.get<IncidentDetail>(`/incidents/${id}`);
    return res.data;
  },
  updateIncident: async (id: string, body: Partial<{ status: string; assigned_to: string; resolution_notes: string }>): Promise<Incident> => {
    const res = await apiClient.patch<Incident>(`/incidents/${id}`, body);
    return res.data;
  },
  addIncidentNote: async (incidentId: string, note: string): Promise<InvestigationNote> => {
    const res = await apiClient.post<InvestigationNote>(`/incidents/${incidentId}/notes`, { note });
    return res.data;
  },

  // Security Events
  events: async (limit = 100, search?: string, userId?: string): Promise<SecurityEvent[]> => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (search) params.append('search', search);
    if (userId) params.append('user_id', userId);
    const res = await apiClient.get<SecurityEvent[]>(`/events?${params.toString()}`);
    return res.data;
  },
  createEvent: async (payload: any) => {
    const res = await apiClient.post('/events', payload);
    return res.data;
  },

  // Policies
  policies: async (): Promise<Policy[]> => {
    const res = await apiClient.get<Policy[]>('/policies');
    return res.data;
  },
  createPolicy: async (body: Partial<Policy>): Promise<Policy> => {
    const res = await apiClient.post<Policy>('/policies', body);
    return res.data;
  },
  updatePolicy: async (id: string, body: Partial<Policy>): Promise<Policy> => {
    const res = await apiClient.patch<Policy>(`/policies/${id}`, body);
    return res.data;
  },
  deletePolicy: async (id: string): Promise<{ status: string }> => {
    const res = await apiClient.delete(`/policies/${id}`);
    return res.data;
  },

  // Assets: Users, Devices, Files, Destinations
  users: async (): Promise<UserRow[]> => {
    const res = await apiClient.get<UserRow[]>('/users');
    return res.data;
  },
  user: async (id: string): Promise<UserDetail> => {
    const res = await apiClient.get<UserDetail>(`/users/${id}`);
    return res.data;
  },
  updateUser: async (id: string, body: Partial<UserRow>): Promise<UserRow> => {
    const res = await apiClient.patch<UserRow>(`/users/${id}`, body);
    return res.data;
  },
  devices: async (): Promise<DeviceRow[]> => {
    const res = await apiClient.get<DeviceRow[]>('/devices');
    return res.data;
  },
  device: async (id: string): Promise<DeviceDetail> => {
    const res = await apiClient.get<DeviceDetail>(`/devices/${id}`);
    return res.data;
  },
  updateDeviceTrust: async (id: string, trustStatus: string, isManaged?: boolean): Promise<DeviceRow> => {
    const res = await apiClient.patch<DeviceRow>(`/devices/${id}/trust`, { trust_status: trustStatus, is_managed: isManaged });
    return res.data;
  },
  files: async (classification?: string): Promise<FileRow[]> => {
    const q = classification && classification !== 'ALL' ? `?classification=${classification}` : '';
    const res = await apiClient.get<FileRow[]>(`/files${q}`);
    return res.data;
  },
  destinations: async (): Promise<DestinationRow[]> => {
    const res = await apiClient.get<DestinationRow[]>('/destinations');
    return res.data;
  },

  // Notifications & Alerts
  notifications: async (limit = 50): Promise<NotificationItem[]> => {
    const res = await apiClient.get<NotificationItem[]>(`/notifications?limit=${limit}`);
    return res.data;
  },
  markNotificationRead: async (id: string): Promise<NotificationItem> => {
    const res = await apiClient.patch<NotificationItem>(`/notifications/${id}/read`);
    return res.data;
  },
  markAllNotificationsRead: async () => {
    const res = await apiClient.post('/notifications/read-all');
    return res.data;
  },
  alerts: async (): Promise<Alert[]> => {
    const res = await apiClient.get<Alert[]>('/alerts');
    return res.data;
  },

  // Audit Logs
  auditLogs: async (limit = 150): Promise<AuditLog[]> => {
    const res = await apiClient.get<AuditLog[]>(`/audit-logs?limit=${limit}`);
    return res.data;
  },

  // Simulation
  scenarios: async (): Promise<Scenario[]> => {
    const res = await apiClient.get<Scenario[]>('/simulation/scenarios');
    return res.data;
  },
  runSimulation: async (scenario: string): Promise<SimulationResult> => {
    const res = await apiClient.post<SimulationResult>('/simulation/run', { scenario });
    return res.data;
  },

  // Export CSV
  downloadReportCsvUrl: () => `${API_BASE}/reports/csv`,
};

// ---- TypeScript Interfaces ----
export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserRow;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
  employee_id?: string;
  department?: string;
  role?: string;
}

export interface Overview {
  total_events: number;
  active_incidents: number;
  critical_incidents: number;
  high_incidents: number;
  critical_threats: number;
  protected_files: number;
  high_risk_users: number;
  monitored_devices: number;
  endpoints_online: number;
  average_risk_score: number;
  last_event_time: string | null;
  highest_risk_event: {
    event_id: string;
    score: number;
    severity: string;
    user_name: string;
    timestamp: string;
  } | null;
  posture_status: string;
}

export interface ChartsData {
  severity_distribution: { name: string; count: number }[];
  status_distribution: { status: string; count: number }[];
  destination_distribution: { type: string; count: number }[];
  top_risky_users: { name: string; department: string; risk_level: string; incidents: number; transfers: number }[];
  events_over_time: { day: string; events: number; incidents: number }[];
}

export interface Entity {
  id: string;
  name: string;
  [k: string]: any;
}

export interface Incident {
  id: string;
  incident_id: string;
  event_id: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  description: string;
  status: 'OPEN' | 'INVESTIGATING' | 'ESCALATED' | 'RESOLVED' | 'CLOSED' | 'FALSE_POSITIVE';
  risk_score: number;
  assigned_to: string | null;
  resolution_notes?: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  user?: Entity | null;
  device?: Entity | null;
  file?: Entity | null;
  destination?: Entity | null;
}

export interface InvestigationNote {
  id: string;
  incident_id: string;
  author_id: string | null;
  author_name: string;
  note: string;
  created_at: string;
}

export interface RiskFactor {
  raw: number;
  weighted: number;
  max: number;
}

export interface RiskBreakdown {
  score: number;
  severity: string;
  file_score: number;
  destination_score: number;
  device_score: number;
  user_score: number;
  volume_score: number;
  time_score: number;
  behavior_score: number;
  reason: string[];
  factors?: Record<string, RiskFactor>;
}

export interface TimelineEntry {
  time: string;
  label: string;
}

export interface AiAssessment {
  summary: string;
  why_risky: string[];
  evidence: string[];
  recommended_action: string;
  confidence: string;
}

export interface IncidentDetail extends Incident {
  risk_breakdown: RiskBreakdown;
  timeline: TimelineEntry[];
  ai_assessment: AiAssessment;
  alerts: Alert[];
  notes: InvestigationNote[];
}

export interface SecurityEvent {
  id: string;
  event_id: string;
  event_type: string;
  timestamp: string;
  file_count: number;
  bytes_transferred: number;
  process_name?: string;
  risk_score?: number;
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  metadata?: Record<string, any>;
  user?: UserRow | null;
  device?: DeviceRow | null;
  file?: FileRow | null;
  destination?: DestinationRow | null;
  risk?: RiskBreakdown;
}

export interface Policy {
  id: string;
  name: string;
  description?: string;
  file_classification?: string | null;
  destination_type?: string | null;
  destination_trust?: string | null;
  device_trust_required?: string | null;
  max_volume_files?: number | null;
  action: 'ALLOW' | 'LOG' | 'ALERT' | 'ESCALATE' | 'BLOCK_SIMULATION';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  enabled: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UserRow {
  id: string;
  employee_id: string;
  name: string;
  email: string;
  department: string;
  role: 'ADMIN' | 'SECURITY_ANALYST' | 'VIEWER' | string;
  job_title?: string;
  manager_id?: string | null;
  manager_name?: string | null;
  risk_level: string;
  status: string;
  created_at?: string;
  incidents?: number;
  transfers?: number;
}

export interface UserDetail extends UserRow {
  total_transfers: number;
  total_incidents: number;
  recent_events: SecurityEvent[];
  incidents_list?: Incident[];
}

export interface DeviceRow {
  id: string;
  device_id: string;
  hostname: string;
  user_id: string;
  operating_system: string;
  ip_address: string;
  trust_status: 'APPROVED' | 'UNKNOWN' | 'UNTRUSTED';
  is_managed: boolean;
  last_seen: string | null;
  agent_status: string;
  created_at?: string;
  assigned_user?: UserRow | null;
}

export interface DeviceDetail extends DeviceRow {
  recent_events: SecurityEvent[];
}

export interface FileRow {
  id: string;
  file_id: string;
  name: string;
  path: string;
  classification: 'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'HIGHLY_CONFIDENTIAL';
  file_type?: string;
  owner_id: string;
  owner_name?: string;
  size: number;
  checksum: string;
  protected: boolean;
}

export interface DestinationRow {
  id: string;
  destination_id: string;
  type: 'LOCAL' | 'NETWORK' | 'USB' | 'CLOUD' | 'EXTERNAL';
  name: string;
  trust_level: 'APPROVED' | 'UNKNOWN' | 'UNTRUSTED';
  approved: boolean;
}

export interface NotificationItem {
  id: string;
  incident_id?: string | null;
  title: string;
  message: string;
  severity: string;
  recipient_name?: string;
  is_read: boolean;
  created_at: string;
}

export interface Alert {
  id: string;
  incident_id: string;
  recipient_id: string;
  recipient_name: string;
  channel: string;
  status: string;
  sent_at: string;
  acknowledged_at?: string | null;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_name?: string;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  metadata: Record<string, any>;
  timestamp: string;
}

export interface Scenario {
  key: string;
  label: string;
  description: string;
  expected: string;
  event_type: string;
  destination: string;
  file: string;
  count: number;
}

export interface SimulationResult {
  event: SecurityEvent;
  risk: RiskBreakdown;
  policy_action: string;
  incident: IncidentDetail | null;
  alerts: Alert[];
  timeline: TimelineEntry[];
}
