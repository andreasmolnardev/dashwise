import type { AuthUserRecord } from '@dashwise/types/sdk';

export const isLocalMockup = () => import.meta.env.DEV && typeof window !== 'undefined' && sessionStorage.getItem('dashwise_local_mockup') === '1';
export const mockToken = 'local-mockup';
export const mockUser: AuthUserRecord = { id: 'mock-user', name: 'Demo user', email: 'demo@example.com', verified: true, appearancePreferences: { themeMode: 'dark', accentColor: '#06b6d4', backgroundImageUrl: '' } };
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const page = () => ({ template: 'modern', columns: { left: {}, middle: { 'main-clock': { index: 0, glanceables: { date: null, weather: null } }, 'link-view': { index: 1 } }, right: {} } });
const pages: Record<string, ReturnType<typeof page> & { pages?: string[] }> = { home: { ...page(), pages: ['home', 'lab', 'media'] }, lab: page(), media: page() };
const widgetData: Record<string, { title: string; subtitle: string; icon: string }> = { weather: { title: 'Weather', subtitle: '18° · Partly cloudy', icon: 'mdi:weather-partly-cloudy' }, system: { title: 'System', subtitle: 'CPU 24% · Memory 4.2 / 16 GB', icon: 'mdi:server' }, storage: { title: 'Storage', subtitle: '2.4 TB of 4 TB used', icon: 'mdi:harddisk' } };
export const mockWidget = (key: string) => { const data = widgetData[key]; const items = [{ title: data.title, subtitle: data.subtitle }]; const widgetJSON = { name: data.title, template: 'vertical-list', properties: { header: { title: data.title, icon: data.icon }, items } }; return { consumer: 'widget', key, consumerKey: key, properties: {}, success: true, data: { items }, blueprint: { template: 'vertical-list', resolved: { header: { title: data.title, icon: data.icon }, items }, widgetJSON } }; };
const links = ['Home Assistant', 'Immich', 'Jellyfin', 'Proxmox', 'Grafana', 'Nextcloud', 'Portainer'].map((title, position) => ({ id: uid(), title, url: `https://${title.toLowerCase().replaceAll(' ', '-')}.local`, iconUrl: `/mockup/icons/${title.toLowerCase().replaceAll(' ', '-')}.webp`, collection: position > 2 ? 'Homelab' : 'Home', position, tags: [] }));
export const mockNotifications = [
  { id: 'notification-backup', content: { title: 'Backup failed', message: 'Two backups need attention' }, status: 'unread', created: new Date().toISOString(), topicId: null, topicName: 'Backups' },
  { id: 'notification-home', content: { title: 'Home Assistant restarting', message: 'Service is restarting' }, status: 'unread', created: new Date().toISOString(), topicId: null, topicName: 'Homelab' },
];
const mockActivities = [
  { id: 'backup', title: '2 backups failed', severity: 'error', source: 'backups' },
  { id: 'home-assistant', title: 'Home Assistant restarting', severity: 'warning', source: 'home-assistant' },
  { id: 'rain', title: 'Heavy rain in 2h', severity: 'info', source: 'weather' },
].map(activity => ({ ...activity, ownerId: 'mock-user', type: 'condition', occurredAt: new Date().toISOString(), createdAt: new Date().toISOString() }));
const collections: Record<string, any[]> = { '/links/home': links, '/links/items': links, '/links/home/groups': ['Home', 'Homelab', 'Media'] as any[], '/links/folders': [], '/links/collections': [], '/links/tags': [], '/integrations': [], '/widgets': [], '/glanceables': [], '/notifications': mockNotifications, '/notifications/topics': [], '/notifications/forwarders': [], '/notifications/topicTokens': [], '/monitoring/hosts': [], '/monitors': [], '/news/feeds': [], '/news/subscriptions': [], '/wallpapers': [], '/activities/definitions': [] };
const mockSessions = [{ sessionId: 'mock-session', displayName: 'Demo browser', lastSeenAt: new Date().toISOString() }];
const mockAPICredentials: { id: string; name: string; prefix: string; scopes: string[]; createdAt: string; expiresAt: string }[] = [];
let installed = false;
export function installMockApi() {
  if (!isLocalMockup() || installed) return;
  installed = true;
  const originalFetch = window.fetch.bind(window);
  const mockFetch: typeof window.fetch = Object.assign(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url, location.href);
    if (!isLocalMockup() || !url.pathname.startsWith('/api/v1/')) return originalFetch(input, init);
    const path = url.pathname.slice('/api/v1'.length);
    const method = request.method.toUpperCase();
    let body: any = {};
    if (!['GET', 'HEAD'].includes(method)) { try { body = await request.clone().json(); } catch { /* uploads have no JSON body */ } }
    let result: any;
    if (path === '/auth/validate-auth' || path === '/auth/validate') result = { user: mockUser, token: mockToken };
    else if (path === '/users/me') result = mockUser;
    else if (path === '/sessions/current') {
      if (method === 'PATCH') mockSessions[0].displayName = body.displayName;
      result = mockSessions[0];
    }
    else if (path === '/sessions') result = mockSessions;
    else if (path.startsWith('/sessions/') && method === 'DELETE') {
      const index = mockSessions.findIndex(session => session.sessionId === decodeURIComponent(path.slice('/sessions/'.length)));
      if (index >= 0) mockSessions.splice(index, 1);
      result = { success: true };
    }
    else if (path === '/auth/api-credentials' && method === 'GET') result = { credentials: mockAPICredentials };
    else if (path === '/auth/api-credentials' && method === 'POST') {
      const now = Date.now();
      const credential = { id: uid(), name: body.name, prefix: 'dw_mock', scopes: ['resources:read'], createdAt: new Date(now).toISOString(), expiresAt: new Date(now + Number(body.expiresInDays) * 86400000).toISOString() };
      mockAPICredentials.push(credential);
      result = { credential, token: `dw_mock_${uid()}` };
    }
    else if (path.startsWith('/auth/api-credentials/') && method === 'DELETE') {
      const index = mockAPICredentials.findIndex(credential => credential.id === decodeURIComponent(path.slice('/auth/api-credentials/'.length)));
      if (index >= 0) mockAPICredentials.splice(index, 1);
      result = { success: true };
    }
    else if (path === '/auth/update-user-property') { mockUser[body.propertyName] = body.propertyValue; result = mockUser; }
    else if (path === '/appConfig') result = { instanceName: 'Dashwise', enableSignup: false, enableSSO: false };
    else if (path === '/wallpapers' && method === 'POST') result = { success: true, path: `data:${body.mimeType || 'image/png'};base64,${body.contentBase64 || ''}` };
    else if (path === '/pageConfig/user-pages') result = Object.keys(pages).map(pageName => ({ pageName, isDefault: Boolean((pages[pageName] as any)?.isDefault) }));
    else if (path === '/pageConfig') {
      const name = body.pageName || url.searchParams.get('pageName') || 'home';
      if (method === 'DELETE' && Object.keys(pages).length > 1) { delete pages[name]; }
      else if (method === 'PUT') {
        if (body.renameTo && pages[name] && body.renameTo !== name) { pages[body.renameTo] = pages[name]; delete pages[name]; }
        else {
          if (body.config?.isDefault) { Object.values(pages).forEach((p: any) => { p.isDefault = false; }); }
          pages[name] = { ...(pages[name] ?? page()), ...body.config };
        }
      }
      const list = Object.keys(pages);
      const def = list.find(k => (pages[k] as any)?.isDefault) ?? list[0];
      if (pages.home) { (pages.home as any).pages = list; (pages.home as any).defaultPage = def; }
      result = pages[body.renameTo || name] ?? null;
    }
    else if (path === '/pageConfig/home') result = { success: true, created: false, config: pages.home };
    else if (path === '/pageConfig/integrationData') result = { success: true, items: Object.keys(widgetData).map(mockWidget) };
    else if (path === '/widgets') result = { Demo: Object.keys(widgetData).map(key => ({ key, name: widgetData[key].title, description: widgetData[key].subtitle, template: 'vertical-list', properties: {} })) };
    else if (path === '/integrations/consumerData') result = widgetData[body.key] ? mockWidget(body.key) : { success: false, error: 'Unknown mock widget' };
    else if (path === '/activities') result = { items: mockActivities, page: 1, perPage: 20, totalItems: mockActivities.length, totalPages: 1 };
    else if (path === '/monitoring/sdk-resources') result = { resources: [] };
    else if (path === '/sdk-integrations/catalog') result = { integrations: [] };
    else if (path === '/sdk-integrations/instances') result = { instances: [] };
    else if (path === '/news/feed') result = { items: [], articles: [] };
    else if (path === '/notifications/markAsRead' || path === '/notifications/dismiss') result = { success: true };
    else {
      const base = Object.keys(collections).sort((a, b) => b.length - a.length).find(key => path === key || path.startsWith(key + '/'));
      if (base) {
        const items = collections[base]; const id = decodeURIComponent(path.slice(base.length + 1));
        if (method === 'GET') result = id ? items.find(item => item.id === id || item === id) ?? null : items;
        else if (method === 'POST') { const item = base === '/links/home/groups' ? body.name : { id: uid(), ...(body.data ?? body) }; items.push(item); result = item; }
        else if (method === 'DELETE') { const index = items.findIndex(item => item.id === id || item === id); if (index >= 0) items.splice(index, 1); result = { success: true }; }
        else { const index = items.findIndex(item => item.id === id || item === body.currentName); if (index >= 0) items[index] = typeof items[index] === 'string' ? body.name : { ...items[index], ...(body.data ?? body) }; result = items[index] ?? { success: true }; }
      } else result = method === 'GET' ? [] : { success: true };
    }
    return new Response(JSON.stringify(result), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }, { preconnect: window.fetch.preconnect });
  window.fetch = mockFetch;
}
