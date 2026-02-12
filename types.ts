
export enum LeadSource {
  FACEBOOK = 'Facebook Ads',
  GOOGLE = 'Google Search',
  WEBSITE = 'Direct Website',
  MANUAL = 'Manual Entry',
  ZILLOW = 'Zillow'
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  source: LeadSource;
  status: string;
  feedback: string;
  createdAt: string;
  tenantId: string;
}

export interface ClientAccount {
  id: string;
  name: string;
  email: string;
  company: string;
  password?: string;
  createdAt: string;
  status: 'active' | 'suspended';
  apiKey?: string;
  webhookUrl?: string;
}

export interface LeadStatus {
  id: string;
  label: string;
  color: string;
}

export interface AppState {
  currentUser: ClientAccount | null;
  leads: Lead[];
  statuses: LeadStatus[];
  isSuperAdmin: boolean;
}
