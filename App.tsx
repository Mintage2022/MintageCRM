
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Lead, LeadSource, ClientAccount, LeadStatus } from './types';
import { DEFAULT_STATUSES, Icons, SUPER_ADMIN_CREDENTIALS } from './constants';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, 
  Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid 
} from 'recharts';
import { GeminiService } from './services/geminiService';

// --- Polished UI Components ---

const SidebarItem = ({ icon: Icon, label, active, onClick }: any) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-2xl transition-all duration-300 group ${
      active 
        ? 'bg-blue-600 text-white shadow-xl shadow-blue-500/30 translate-x-1' 
        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    <div className={`${active ? 'text-white' : 'text-slate-400 group-hover:text-blue-600'} transition-colors`}>
      <Icon />
    </div>
    <span className="font-bold text-sm tracking-tight">{label}</span>
  </button>
);

const Card = ({ children, title, subtitle, action, footer, className = "" }: any) => (
  <div className={`bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-500 ${className}`}>
    {(title || action) && (
      <div className="px-10 py-8 border-b border-slate-50 flex items-center justify-between">
        <div>
          <h3 className="font-black text-slate-900 tracking-tighter text-lg">{title}</h3>
          {subtitle && <p className="text-[10px] text-slate-400 font-black mt-1 uppercase tracking-[0.2em]">{subtitle}</p>}
        </div>
        {action}
      </div>
    )}
    <div className="p-10 flex-1">{children}</div>
    {footer && <div className="px-10 py-6 bg-slate-50 border-t border-slate-100">{footer}</div>}
  </div>
);

const CopyBadge = ({ text, label }: { text: string, label: string }) => {
  const [copied, setCopied] = useState(false);
  const onCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex flex-col space-y-2">
      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</label>
      <div className="flex items-center space-x-3 bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 group hover:border-blue-300 transition-colors">
        <code className="text-xs text-blue-700 font-mono truncate flex-1 font-bold">{text}</code>
        <button onClick={onCopy} className="text-slate-400 hover:text-blue-600 p-2 hover:bg-white rounded-xl transition-all shadow-sm">
          {copied ? <Icons.Check /> : <Icons.Copy />}
        </button>
      </div>
    </div>
  );
};

// --- Main Application Core ---

const App: React.FC = () => {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState<ClientAccount | null>(null);
  const [clients, setClients] = useState<ClientAccount[]>([]);
  const [view, setView] = useState<'dashboard' | 'leads' | 'settings' | 'integrations' | 'clients'>('dashboard');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [statuses, setStatuses] = useState<LeadStatus[]>(DEFAULT_STATUSES);
  
  // Dashboard Metrics & Filters
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [selectedSource, setSelectedSource] = useState<string>('all');

  // Interactive UI State
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loginMode, setLoginMode] = useState<'client' | 'admin'>('client');
  const [authError, setAuthError] = useState('');
  const [isSimulatingLead, setIsSimulatingLead] = useState(false);

  const gemini = useMemo(() => new GeminiService(), []);

  // Multi-Tenant Data Management
  useEffect(() => {
    const storedClients = localStorage.getItem('mintage_clients_v3');
    if (storedClients) {
      setClients(JSON.parse(storedClients));
    } else {
      const demoClients: ClientAccount[] = [
        { id: 'tid_001', name: 'James Wilson', company: 'Wilson Luxury Properties', email: 'james@wilson.com', createdAt: new Date().toISOString(), status: 'active', apiKey: 'mint_live_839201x', webhookUrl: 'https://crm.mintagemarkcomm.com/api/v1/webhook/tid_001' },
      ];
      setClients(demoClients);
      localStorage.setItem('mintage_clients_v3', JSON.stringify(demoClients));
    }
  }, []);

  useEffect(() => {
    if (currentUser) {
      const tenantLeads = localStorage.getItem(`mintage_leads_v3_${currentUser.id}`);
      setLeads(tenantLeads ? JSON.parse(tenantLeads) : []);
      
      const tenantStatuses = localStorage.getItem(`mintage_statuses_v3_${currentUser.id}`);
      setStatuses(tenantStatuses ? JSON.parse(tenantStatuses) : DEFAULT_STATUSES);
    }
  }, [currentUser]);

  const saveLeads = useCallback((newLeads: Lead[]) => {
    setLeads(newLeads);
    if (currentUser) {
      localStorage.setItem(`mintage_leads_v3_${currentUser.id}`, JSON.stringify(newLeads));
    }
  }, [currentUser]);

  // Auth Engine
  const handleLogin = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError('');
    const data = new FormData(e.currentTarget);
    const email = data.get('email') as string;
    const pass = data.get('password') as string;

    if (loginMode === 'admin') {
      if (email === SUPER_ADMIN_CREDENTIALS.email && pass === SUPER_ADMIN_CREDENTIALS.password) {
        setIsSuperAdmin(true);
        setView('dashboard');
      } else setAuthError('Administrator verification failed.');
    } else {
      const client = clients.find(c => c.email === email);
      if (client && pass === 'password') {
        setCurrentUser(client);
        setView('dashboard');
      } else setAuthError('Client identification failed. Use "password" for demo.');
    }
  };

  const handleCreateClient = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const tid = `tid_${Math.random().toString(36).substr(2, 6)}`;
    const newClient: ClientAccount = {
      id: tid,
      name: data.get('name') as string,
      email: data.get('email') as string,
      company: data.get('company') as string,
      createdAt: new Date().toISOString(),
      status: 'active',
      apiKey: `mint_sk_live_${Math.random().toString(36).substr(2, 12)}`,
      webhookUrl: `https://crm.mintagemarkcomm.com/api/v1/webhook/${tid}`
    };
    const updated = [...clients, newClient];
    setClients(updated);
    localStorage.setItem('mintage_clients_v3', JSON.stringify(updated));
    setIsClientModalOpen(false);
  };

  // Real-Time Simulation Feature
  const simulateWebhookLead = () => {
    setIsSimulatingLead(true);
    setTimeout(() => {
      const names = ['Alice Zhang', 'Marcus Thorne', 'Sofia Garcia', 'Kevin O\'Leary'];
      const sources = [LeadSource.FACEBOOK, LeadSource.GOOGLE, LeadSource.WEBSITE];
      const newLead: Lead = {
        id: Math.random().toString(36).substr(2, 9),
        name: names[Math.floor(Math.random() * names.length)],
        email: `prospect_${Math.floor(Math.random() * 1000)}@gmail.com`,
        phone: '+1 (555) 000-0000',
        source: sources[Math.floor(Math.random() * sources.length)],
        status: 'new',
        feedback: 'Inbound lead received via automated webhook integration.',
        createdAt: new Date().toISOString(),
        tenantId: currentUser?.id || '',
      };
      saveLeads([newLead, ...leads]);
      setIsSimulatingLead(false);
    }, 1200);
  };

  const filteredLeads = useMemo(() => {
    return leads.filter(l => {
      const sourceMatch = selectedSource === 'all' || l.source === selectedSource;
      const date = new Date(l.createdAt).getTime();
      const startMatch = !dateRange.start || date >= new Date(dateRange.start).getTime();
      const endMatch = !dateRange.end || date <= new Date(dateRange.end).getTime() + 86400000;
      return sourceMatch && startMatch && endMatch;
    });
  }, [leads, selectedSource, dateRange]);

  const sourceChartData = useMemo(() => {
    const counts = filteredLeads.reduce((acc: any, l) => {
      acc[l.source] = (acc[l.source] || 0) + 1;
      return acc;
    }, {});
    return Object.keys(counts).map(name => ({ name, value: counts[name] }));
  }, [filteredLeads]);

  const runAiAnalysis = async () => {
    setIsAnalyzing(true);
    const result = await gemini.analyzeLeads(filteredLeads);
    setAiAnalysis(result);
    setIsAnalyzing(false);
  };

  const COLORS = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#dc2626'];

  if (!currentUser && !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6 font-['Inter'] selection:bg-blue-500 selection:text-white">
        <div className="max-w-md w-full animate-in fade-in zoom-in duration-1000">
          <div className="text-center mb-12">
            <div className="inline-flex bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 p-6 rounded-[2.5rem] mb-8 shadow-2xl shadow-blue-500/50 transform -rotate-6 hover:rotate-0 transition-all duration-500 cursor-pointer border border-white/20">
              <span className="text-white font-black text-4xl tracking-tighter">M</span>
            </div>
            <h1 className="text-white text-4xl font-black tracking-tighter mb-2">Mintage CRM</h1>
            <p className="text-blue-400 font-black uppercase text-[10px] tracking-[0.4em]">Proprietary Real Estate Intel</p>
          </div>

          <div className="bg-white rounded-[3.5rem] p-12 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-600 to-purple-600"></div>
            
            <div className="flex bg-slate-100 p-2 rounded-2xl mb-10">
              <button onClick={() => setLoginMode('client')} className={`flex-1 py-3 text-xs font-black rounded-xl transition-all ${loginMode === 'client' ? 'bg-white text-blue-600 shadow-xl' : 'text-slate-400'}`}>CLIENT</button>
              <button onClick={() => setLoginMode('admin')} className={`flex-1 py-3 text-xs font-black rounded-xl transition-all ${loginMode === 'admin' ? 'bg-white text-blue-600 shadow-xl' : 'text-slate-400'}`}>ADMIN</button>
            </div>

            <form onSubmit={handleLogin} className="space-y-8">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Gateway Email</label>
                <input name="email" type="email" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-sm font-bold focus:ring-2 focus:ring-blue-600 transition-all shadow-inner" placeholder="name@company.com" />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Security Passphrase</label>
                <input name="password" type="password" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-sm font-bold focus:ring-2 focus:ring-blue-600 transition-all shadow-inner" placeholder="••••••••" />
              </div>
              {authError && <div className="bg-rose-50 text-rose-600 text-xs font-black p-4 rounded-xl text-center border border-rose-100 uppercase tracking-wider">{authError}</div>}
              <button type="submit" className="w-full bg-slate-900 text-white py-6 rounded-[2rem] font-black text-sm tracking-[0.2em] hover:bg-blue-600 transition-all shadow-2xl hover:shadow-blue-500/40 active:scale-95 uppercase">
                Authorize Session
              </button>
            </form>
          </div>
          <p className="text-center mt-12 text-slate-500 text-[10px] font-black tracking-[0.3em] uppercase opacity-50">Authorized by Mintage Markcomm Infrastructure</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 selection:bg-blue-100 selection:text-blue-900 font-['Inter']">
      {/* Dynamic Sidebar */}
      <aside className="w-80 bg-white border-r border-slate-200 p-10 hidden lg:flex flex-col sticky top-0 h-screen">
        <div className="mb-16 flex items-center space-x-4 group cursor-pointer" onClick={() => setView('dashboard')}>
          <div className="bg-slate-900 p-3 rounded-2xl group-hover:bg-blue-600 transition-all duration-500 shadow-lg shadow-slate-900/10">
            <span className="text-white font-black text-sm leading-none">M</span>
          </div>
          <span className="font-black text-2xl tracking-tighter text-slate-900 group-hover:text-blue-600 transition-colors">Mintage</span>
        </div>
        
        <nav className="space-y-2 flex-1">
          {isSuperAdmin ? (
            <>
              <SidebarItem icon={Icons.Dashboard} label="Admin Overview" active={view === 'dashboard'} onClick={() => setView('dashboard')} />
              <SidebarItem icon={Icons.Users} label="Tenant Network" active={view === 'clients'} onClick={() => setView('clients')} />
              <SidebarItem icon={Icons.Settings} label="Global Config" active={view === 'settings'} onClick={() => setView('settings')} />
            </>
          ) : (
            <>
              <SidebarItem icon={Icons.Dashboard} label="Market Insights" active={view === 'dashboard'} onClick={() => setView('dashboard')} />
              <SidebarItem icon={Icons.Leads} label="Active Pipeline" active={view === 'leads'} onClick={() => setView('leads')} />
              <SidebarItem icon={Icons.Integrations} label="Digital Connectors" active={view === 'integrations'} onClick={() => setView('integrations')} />
              <SidebarItem icon={Icons.Settings} label="System Workflow" active={view === 'settings'} onClick={() => setView('settings')} />
            </>
          )}
        </nav>

        <div className="mt-auto">
          <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden group shadow-2xl shadow-slate-900/20">
            <div className="absolute -top-4 -right-4 p-8 opacity-10 transform rotate-12 group-hover:rotate-0 transition-transform">
              <Icons.AIAgent />
            </div>
            <div className="relative z-10">
              <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2">{isSuperAdmin ? 'Master Admin' : 'Node Operator'}</p>
              <h5 className="font-black text-sm tracking-tight truncate mb-6">{isSuperAdmin ? 'Super Administrator' : currentUser?.name}</h5>
              <button 
                onClick={() => { setCurrentUser(null); setIsSuperAdmin(false); setView('dashboard'); }}
                className="w-full py-4 rounded-xl border border-white/10 text-[10px] font-black text-white/50 hover:text-rose-400 hover:border-rose-400/30 transition-all uppercase tracking-widest bg-white/5"
              >
                End Session
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Primary Interaction Workspace */}
      <main className="flex-1 overflow-y-auto px-12 pb-20">
        <header className="py-12 flex items-center justify-between sticky top-0 bg-slate-50/90 backdrop-blur-xl z-40">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/50"></span>
              <span className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em]">
                {isSuperAdmin ? 'Global Infrastructure Console' : `Active Tenant: ${currentUser?.company}`}
              </span>
            </div>
            <h2 className="text-5xl font-black text-slate-900 tracking-tighter leading-none capitalize">
              {view === 'clients' ? 'Management' : view}
            </h2>
          </div>
          <div className="hidden xl:flex items-center space-x-6">
            <div className="bg-white border border-slate-200 px-6 py-3 rounded-2xl shadow-sm">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2">Network Node:</span>
              <span className="text-xs font-black text-blue-600">crm.mintagemarkcomm.com</span>
            </div>
          </div>
        </header>

        {/* Super Admin Interface */}
        {isSuperAdmin && view === 'clients' && (
          <div className="space-y-10 animate-in fade-in slide-in-from-bottom-6 duration-700">
            <div className="flex justify-between items-end">
              <div>
                <p className="text-slate-500 font-bold max-w-sm leading-relaxed">System-wide control over {clients.length} provisioned client instances.</p>
              </div>
              <button onClick={() => setIsClientModalOpen(true)} className="bg-blue-600 text-white px-10 py-5 rounded-[2rem] text-xs font-black uppercase tracking-widest hover:bg-blue-700 hover:shadow-2xl hover:shadow-blue-500/30 transition-all active:scale-95 shadow-xl shadow-blue-500/10">
                + New Tenant Provision
              </button>
            </div>

            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="pb-8 text-[11px] font-black text-slate-400 uppercase tracking-widest">Client Ecosystem</th>
                      <th className="pb-8 text-[11px] font-black text-slate-400 uppercase tracking-widest">Primary Op</th>
                      <th className="pb-8 text-[11px] font-black text-slate-400 uppercase tracking-widest text-center">Data Points</th>
                      <th className="pb-8 text-[11px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                      <th className="pb-8 text-[11px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {clients.map(client => (
                      <tr key={client.id} className="group hover:bg-slate-50 transition-colors">
                        <td className="py-8">
                          <div className="font-black text-slate-900 text-xl tracking-tighter group-hover:text-blue-600 transition-colors">{client.company}</div>
                          <div className="text-[10px] font-black text-slate-400 font-mono mt-1 tracking-widest uppercase">{client.id}</div>
                        </td>
                        <td className="py-8">
                          <div className="font-bold text-slate-800 text-sm tracking-tight">{client.name}</div>
                          <div className="text-xs text-slate-400 font-medium">{client.email}</div>
                        </td>
                        <td className="py-8 text-center">
                          <span className="inline-flex bg-blue-50 text-blue-700 px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest">
                            {JSON.parse(localStorage.getItem(`mintage_leads_v3_${client.id}`) || '[]').length} OBJECTS
                          </span>
                        </td>
                        <td className="py-8">
                          <span className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-[0.1em] border border-emerald-100/50">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm"></span>
                            <span>{client.status}</span>
                          </span>
                        </td>
                        <td className="py-8 text-right">
                          <button className="bg-white border border-slate-200 p-3 rounded-2xl text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm">
                            <Icons.Settings />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* Client Interface - Dashboard */}
        {!isSuperAdmin && view === 'dashboard' && (
          <div className="space-y-12 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
              <div className="lg:col-span-1 space-y-10">
                <Card title="Traffic Nodes" subtitle="Filters for global lead data">
                  <div className="space-y-8">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Origin Filter</label>
                      <select 
                        value={selectedSource}
                        onChange={(e) => setSelectedSource(e.target.value)}
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-xs font-black focus:ring-2 focus:ring-blue-600 transition-all shadow-inner uppercase tracking-wider"
                      >
                        <option value="all">Global Matrix</option>
                        {Object.values(LeadSource).map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Cycle Range</label>
                      <div className="space-y-3">
                        <input type="date" value={dateRange.start} onChange={(e) => setDateRange({...dateRange, start: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-4 text-[11px] font-black focus:ring-2 focus:ring-blue-600" />
                        <input type="date" value={dateRange.end} onChange={(e) => setDateRange({...dateRange, end: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-4 text-[11px] font-black focus:ring-2 focus:ring-blue-600" />
                      </div>
                    </div>
                  </div>
                </Card>

                <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 rounded-[3rem] p-10 text-white shadow-2xl shadow-blue-500/40 transform hover:scale-[1.02] transition-transform duration-500 relative overflow-hidden group">
                  <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-1000"></div>
                  <p className="text-[11px] font-black text-blue-200 uppercase tracking-[0.3em] mb-4">Pipeline Velocity</p>
                  <h4 className="text-6xl font-black tracking-tighter mb-4">{filteredLeads.length}</h4>
                  <p className="text-[11px] font-bold text-blue-100 leading-relaxed uppercase tracking-wider">Prospects captured across integrated channels.</p>
                </div>
              </div>

              <div className="lg:col-span-3 h-[550px]">
                <Card title="Acquisition Attribution" subtitle="Real-time segmentation by source">
                  {sourceChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={sourceChartData}
                          innerRadius={120}
                          outerRadius={160}
                          paddingAngle={10}
                          dataKey="value"
                          stroke="none"
                        >
                          {sourceChartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ borderRadius: '32px', border: 'none', boxShadow: '0 40px 100px -20px rgba(0,0,0,0.2)', padding: '20px', fontWeight: '900', fontSize: '12px' }} 
                        />
                        <Legend verticalAlign="bottom" height={36} iconType="circle" />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-slate-200 space-y-6">
                       <div className="w-24 h-24 border-4 border-slate-100 border-dashed rounded-full animate-spin"></div>
                       <p className="font-black uppercase tracking-widest text-[10px]">Awaiting Data Streams...</p>
                    </div>
                  )}
                </Card>
              </div>
            </div>

            <Card 
              title="Mintage AI Strategic Analysis" 
              subtitle="Proprietary insight engine powered by Gemini 3"
              action={
                <button 
                  onClick={runAiAnalysis}
                  disabled={isAnalyzing}
                  className="bg-slate-900 text-white px-8 py-4 rounded-[2rem] text-[10px] font-black uppercase tracking-[0.2em] hover:bg-blue-600 transition-all shadow-xl active:scale-95 flex items-center space-x-2"
                >
                  <Icons.AIAgent />
                  <span>{isAnalyzing ? 'Decoding Signals...' : 'Generate Analysis'}</span>
                </button>
              }
            >
              {aiAnalysis ? (
                <div className="prose prose-slate max-w-none prose-p:font-bold prose-p:text-slate-600 prose-p:leading-relaxed prose-headings:font-black prose-headings:tracking-tighter animate-in fade-in duration-1000">
                  {aiAnalysis.split('\n').map((line, i) => <p key={i}>{line}</p>)}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="h-24 w-24 bg-slate-50 rounded-[3rem] flex items-center justify-center text-slate-200 mb-8 border border-slate-100 shadow-inner group cursor-pointer hover:bg-blue-50 transition-colors duration-500">
                    <div className="group-hover:text-blue-500 transition-colors transform group-hover:scale-125 duration-500"><Icons.AIAgent /></div>
                  </div>
                  <h5 className="font-black text-slate-900 text-2xl tracking-tighter mb-3">Intelligence Awaiting Command</h5>
                  <p className="text-slate-400 text-sm font-bold max-w-md mx-auto leading-relaxed uppercase tracking-widest text-[10px]">Our neural network is ready to synthesize patterns from your {leads.length} prospects.</p>
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Client Interface - Leads */}
        {!isSuperAdmin && view === 'leads' && (
          <div className="space-y-12 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end space-y-6 md:space-y-0">
              <div>
                <p className="text-slate-500 font-bold max-w-md leading-relaxed">High-fidelity view of your prospect ecosystem and conversion funnel.</p>
              </div>
              <div className="flex space-x-4">
                <button 
                  onClick={simulateWebhookLead}
                  disabled={isSimulatingLead}
                  className="bg-white border border-slate-200 text-slate-600 px-8 py-5 rounded-[2rem] text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all flex items-center space-x-3 shadow-sm disabled:opacity-50"
                >
                  <span className={`w-2 h-2 rounded-full ${isSimulatingLead ? 'bg-blue-500 animate-ping' : 'bg-slate-300'}`}></span>
                  <span>Simulate Real-Time Inbound</span>
                </button>
                <button 
                  onClick={() => setIsLeadModalOpen(true)}
                  className="bg-blue-600 text-white px-10 py-5 rounded-[2rem] text-xs font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/20 active:scale-95 flex items-center space-x-3"
                >
                  <Icons.Plus />
                  <span>Manual Injection</span>
                </button>
              </div>
            </div>

            <Card>
              <div className="overflow-x-auto -mx-10">
                <table className="w-full text-left min-w-[1100px]">
                  <thead>
                    <tr className="bg-slate-50/50">
                      <th className="pl-14 py-8 text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Prospect Persona</th>
                      <th className="py-8 text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Acquisition Node</th>
                      <th className="py-8 text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Workflow Phase</th>
                      <th className="py-8 text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Inquiry Summary</th>
                      <th className="pr-14 py-8 text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] text-right">Ops</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {filteredLeads.map(lead => (
                      <tr key={lead.id} className="group hover:bg-slate-50/70 transition-all duration-300">
                        <td className="pl-14 py-8">
                          <div className="font-black text-slate-900 tracking-tighter text-lg group-hover:text-blue-600 transition-colors">{lead.name}</div>
                          <div className="flex items-center space-x-3 text-[10px] font-black text-slate-400 mt-2 tracking-wider uppercase">
                            <span>{lead.email}</span>
                            <span className="w-1 h-1 rounded-full bg-slate-200"></span>
                            <span>{lead.phone}</span>
                          </div>
                        </td>
                        <td className="py-8">
                          <span className="inline-flex items-center px-4 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-[10px] font-black uppercase tracking-widest border border-slate-200/50">
                            {lead.source}
                          </span>
                        </td>
                        <td className="py-8">
                          <select 
                            value={lead.status}
                            onChange={(e) => {
                              const updated = leads.map(l => l.id === lead.id ? { ...l, status: e.target.value } : l);
                              saveLeads(updated);
                            }}
                            className={`text-[10px] font-black rounded-full px-5 py-2.5 border-none focus:ring-4 focus:ring-blue-500/10 transition-all cursor-pointer uppercase tracking-widest ${
                              statuses.find(s => s.id === lead.status)?.color || 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {statuses.map(s => <option key={s.id} value={s.id} className="bg-white text-slate-900 font-bold">{s.label}</option>)}
                          </select>
                        </td>
                        <td className="py-8 max-w-xs">
                          <p className="text-xs text-slate-500 font-bold italic line-clamp-2 leading-relaxed">"{lead.feedback}"</p>
                        </td>
                        <td className="pr-14 py-8 text-right">
                           <button onClick={() => {
                             if(confirm('Purge prospect record?')) saveLeads(leads.filter(l => l.id !== lead.id));
                           }} className="text-slate-300 hover:text-rose-500 transition-all p-3 hover:bg-rose-50 rounded-2xl">
                             <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                           </button>
                        </td>
                      </tr>
                    ))}
                    {!filteredLeads.length && (
                      <tr>
                        <td colSpan={5} className="py-40 text-center">
                          <div className="inline-flex flex-col items-center">
                             <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-200 mb-6"><Icons.Leads /></div>
                             <p className="text-slate-300 font-black uppercase tracking-[0.3em] text-[10px]">Zero Prospect Match In Local Memory</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* Client Interface - Connectors */}
        {!isSuperAdmin && view === 'integrations' && (
          <div className="space-y-16 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-12">
              <Card title="Production API Environment" subtitle="Headless CRM access layer">
                <div className="space-y-10">
                   <CopyBadge text={currentUser?.apiKey || ''} label="Tenant Secret Key (MINT_SK)" />
                   <CopyBadge text={currentUser?.webhookUrl || ''} label="Real-Time Inbound Endpoint" />
                   <div className="bg-blue-600 rounded-[2rem] p-8 text-white relative overflow-hidden group">
                     <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-150 transition-transform duration-1000 rotate-12"><Icons.Integrations /></div>
                     <p className="text-[10px] font-black uppercase tracking-widest text-blue-100 mb-4">Ingestion Logic</p>
                     <p className="text-sm font-bold leading-relaxed mb-6">Automate your lead flow. POST any JSON object containing <span className="text-blue-200 font-mono underline decoration-dotted">name</span> and <span className="text-blue-200 font-mono underline decoration-dotted">contact</span> to your endpoint.</p>
                     <button className="bg-white/10 hover:bg-white/20 px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">Documentation Hub</button>
                   </div>
                </div>
              </Card>

              <div className="space-y-8">
                {[
                  { name: 'Facebook Ads API', logo: 'F', color: 'bg-[#1877F2]', desc: 'Synchronize Lead Gen Campaigns.', status: 'Ready' },
                  { name: 'Google Ads (Webhooks)', logo: 'G', color: 'bg-[#EA4335]', desc: 'Direct Search Ingestion.', status: 'Provisioned' },
                  { name: 'Website Landing Pages', logo: 'W', color: 'bg-slate-900', desc: 'Direct Form SDK Hook.', status: 'Active' },
                  { name: 'GA4 Conversion Link', logo: 'A', color: 'bg-emerald-500', desc: 'Export ROI data back to Google.', status: 'Synced' },
                ].map(item => (
                  <div key={item.name} className="bg-white border border-slate-200 rounded-[2.5rem] p-8 flex items-center space-x-8 hover:shadow-2xl hover:shadow-slate-200/50 transition-all cursor-pointer group">
                    <div className={`${item.color} h-16 w-16 rounded-[1.5rem] flex items-center justify-center text-white text-2xl font-black shadow-2xl shadow-black/5 transform group-hover:rotate-12 transition-all duration-500`}>
                      {item.logo}
                    </div>
                    <div className="flex-1">
                      <h5 className="font-black text-slate-900 tracking-tighter uppercase text-sm mb-1">{item.name}</h5>
                      <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{item.desc}</p>
                    </div>
                    <div className="flex flex-col items-end space-y-2">
                       <span className={`text-[10px] font-black uppercase tracking-[0.2em] px-3 py-1 rounded-lg ${item.status === 'Active' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-400'}`}>
                         {item.status}
                       </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Card title="Sync Engine Execution Map" subtitle="Infrastructure workflow logic">
               <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
                  {[
                    { step: 'Phase I', title: 'Socket Init', desc: 'Establish handshake between ad network and Mintage API.' },
                    { step: 'Phase II', title: 'Data Scrub', desc: 'AI filters out spam and pre-qualifies prospect intent.' },
                    { step: 'Phase III', title: 'Pipeline Inject', desc: 'Lead appears in your board with real-time push notice.' }
                  ].map(s => (
                    <div key={s.step} className="bg-slate-50 p-10 rounded-[3rem] relative overflow-hidden group hover:bg-white border border-transparent hover:border-slate-100 transition-all duration-500">
                      <span className="absolute -top-4 -right-2 text-7xl font-black text-slate-100/50 group-hover:text-blue-50/50 transition-colors pointer-events-none">{s.step[0]}</span>
                      <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-3">{s.step}</p>
                      <h6 className="font-black text-slate-900 mb-4 text-sm tracking-tight uppercase">{s.title}</h6>
                      <p className="text-xs text-slate-400 font-bold leading-relaxed">{s.desc}</p>
                    </div>
                  ))}
               </div>
            </Card>
          </div>
        )}

        {/* Client Interface - Settings */}
        {!isSuperAdmin && view === 'settings' && (
          <div className="max-w-4xl space-y-12 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <section>
              <div className="flex justify-between items-end mb-8">
                <h3 className="text-3xl font-black text-slate-900 tracking-tighter">Workflow Lifecycle</h3>
                <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.3em]">Configure Pipeline States</p>
              </div>
              <Card>
                <div className="space-y-6">
                  {statuses.map(s => (
                    <div key={s.id} className="flex items-center justify-between p-6 bg-slate-50 border border-slate-100 rounded-[2rem] group hover:bg-white hover:shadow-xl hover:shadow-slate-100 transition-all duration-500">
                      <div className="flex items-center space-x-6">
                        <div className={`h-5 w-5 rounded-full ${s.color.split(' ')[0]} shadow-lg`}></div>
                        <span className="font-black text-slate-900 uppercase tracking-widest text-xs">{s.label}</span>
                      </div>
                      <button className="opacity-0 group-hover:opacity-100 transition-all text-slate-300 hover:text-blue-600 transform group-hover:scale-110">
                        <Icons.Settings />
                      </button>
                    </div>
                  ))}
                  <button className="w-full border-4 border-dashed border-slate-100 py-10 text-slate-300 rounded-[3rem] text-[11px] font-black uppercase tracking-[0.3em] hover:border-blue-200 hover:text-blue-500 hover:bg-blue-50/30 transition-all duration-500">
                    + Define New Phase
                  </button>
                </div>
              </Card>
            </section>

            <section>
               <h3 className="text-3xl font-black text-slate-900 tracking-tighter mb-8">System Properties</h3>
               <Card>
                 <div className="grid grid-cols-2 gap-10">
                   <div className="space-y-4">
                     <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Operator Name</label>
                     <input defaultValue={currentUser?.name} className="w-full bg-slate-50 border-none rounded-2xl p-5 text-sm font-bold" />
                   </div>
                   <div className="space-y-4">
                     <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Business Entity</label>
                     <input defaultValue={currentUser?.company} className="w-full bg-slate-50 border-none rounded-2xl p-5 text-sm font-bold" />
                   </div>
                 </div>
                 <button className="mt-10 bg-slate-900 text-white px-10 py-5 rounded-[2rem] text-xs font-black uppercase tracking-widest hover:bg-blue-600 transition-all shadow-xl active:scale-95">Update Profile</button>
               </Card>
            </section>
          </div>
        )}
      </main>

      {/* GLOBAL MODALS - Polished UX */}
      {isClientModalOpen && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-2xl z-[100] flex items-center justify-center p-8 animate-in fade-in duration-300">
          <div className="bg-white rounded-[4rem] w-full max-w-xl shadow-2xl p-14 animate-in zoom-in duration-500 relative overflow-hidden">
             <div className="absolute top-0 left-0 w-full h-3 bg-gradient-to-r from-blue-600 to-indigo-700"></div>
             <div className="flex justify-between items-center mb-12">
               <div>
                 <h3 className="text-4xl font-black text-slate-900 tracking-tighter">Provision Tenant</h3>
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Initialize new client instance</p>
               </div>
               <button onClick={() => setIsClientModalOpen(false)} className="bg-slate-50 p-4 rounded-3xl text-slate-400 hover:text-slate-900 transition-all">
                 <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
               </button>
             </div>
             <form onSubmit={handleCreateClient} className="space-y-8">
               <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Corporate Entity</label>
                    <input name="company" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-sm font-bold focus:ring-2 focus:ring-blue-600 shadow-inner" placeholder="e.g. Luxe Realty" />
                  </div>
                  <div className="space-y-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Master Admin</label>
                    <input name="name" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-sm font-bold focus:ring-2 focus:ring-blue-600 shadow-inner" placeholder="e.g. Alex Rivera" />
                  </div>
               </div>
               <div className="space-y-3">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Access Credentials (Email)</label>
                  <input name="email" type="email" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-sm font-bold focus:ring-2 focus:ring-blue-600 shadow-inner" placeholder="admin@company.com" />
               </div>
               <div className="bg-blue-50/80 p-8 rounded-[2.5rem] border border-blue-100/50">
                  <p className="text-[11px] text-blue-900 font-bold leading-relaxed uppercase tracking-wider">
                    <span className="text-blue-600 font-black">SECURITY NOTE:</span> Default session key is <span className="underline font-black decoration-2 underline-offset-4">password</span>. Tenant will be prompted for key rotation upon initial login.
                  </p>
               </div>
               <button type="submit" className="w-full bg-slate-900 text-white py-7 rounded-[2.5rem] font-black text-xs tracking-[0.3em] hover:bg-blue-600 transition-all shadow-2xl active:scale-95 uppercase">
                 Execute Provisioning
               </button>
             </form>
          </div>
        </div>
      )}

      {isLeadModalOpen && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-2xl z-[100] flex items-center justify-center p-8 animate-in fade-in duration-300">
          <div className="bg-white rounded-[4rem] w-full max-w-xl shadow-2xl p-14 animate-in zoom-in duration-500 relative overflow-hidden">
             <div className="absolute top-0 left-0 w-full h-3 bg-gradient-to-r from-emerald-500 to-teal-600"></div>
             <div className="flex justify-between items-center mb-12">
               <div>
                 <h3 className="text-4xl font-black text-slate-900 tracking-tighter">Prospect Entry</h3>
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Inject manual data point</p>
               </div>
               <button onClick={() => setIsLeadModalOpen(false)} className="bg-slate-50 p-4 rounded-3xl text-slate-400 hover:text-slate-900 transition-all">
                 <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
               </button>
             </div>
             <form onSubmit={(e) => {
               e.preventDefault();
               const data = new FormData(e.currentTarget);
               const nl: Lead = {
                 id: Math.random().toString(36).substr(2, 9),
                 name: data.get('name') as string,
                 email: data.get('email') as string,
                 phone: data.get('phone') as string,
                 source: data.get('source') as LeadSource,
                 status: data.get('status') as string,
                 feedback: data.get('feedback') as string,
                 createdAt: new Date().toISOString(),
                 tenantId: currentUser?.id || '',
               };
               saveLeads([nl, ...leads]);
               setIsLeadModalOpen(false);
             }} className="space-y-6">
               <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Full Persona Name</label>
                    <input name="name" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-sm font-bold focus:ring-2 focus:ring-emerald-500 shadow-inner" />
                  </div>
                  <div className="space-y-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Global Contact ID</label>
                    <input name="phone" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-sm font-bold focus:ring-2 focus:ring-emerald-500 shadow-inner" />
                  </div>
               </div>
               <div className="space-y-3">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Electronic Mail</label>
                  <input name="email" type="email" required className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-sm font-bold focus:ring-2 focus:ring-emerald-500 shadow-inner" />
               </div>
               <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Origin</label>
                    <select name="source" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-xs font-black uppercase tracking-wider">
                      {Object.values(LeadSource).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="space-y-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Initial Phase</label>
                    <select name="status" className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-xs font-black uppercase tracking-wider">
                      {statuses.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </div>
               </div>
               <div className="space-y-3">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Prospect Requirements</label>
                  <textarea name="feedback" rows={3} className="w-full bg-slate-50 border-none rounded-2xl px-6 py-5 text-sm font-bold" placeholder="Property type, budget, timeline..."></textarea>
               </div>
               <button type="submit" className="w-full bg-emerald-600 text-white py-7 rounded-[2.5rem] font-black text-xs tracking-[0.3em] hover:bg-emerald-700 transition-all shadow-2xl active:scale-95 uppercase">
                 Commit Prospect to DB
               </button>
             </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
