
import React, { useState, useEffect } from 'react';
import pb from '@/lib/pocketbaseClient';
import Header from '@/components/dashboard/Header.jsx';
import TicketQueue from '@/components/dashboard/TicketQueue.jsx';
import TicketDetail from '@/components/dashboard/TicketDetail.jsx';
import { useToast } from '@/components/ui/use-toast';

const API_BASE = '/hcgi/api';

const HermesDashboard = () => {
  const [tickets, setTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  // draft is owned here so QuickActions (grandchild) can read it via props
  const [draft, setDraft] = useState('');
  const { toast } = useToast();

  // Tenant config state — derived from the selected ticket or manual selection
  const [availableConfigs, setAvailableConfigs] = useState([]);
  const [tenantConfigContent, setTenantConfigContent] = useState(null);
  const [activeTenantPath, setActiveTenantPath] = useState('');

  // Fetch available configs on mount
  useEffect(() => {
    const fetchConfigs = async () => {
      try {
        const resp = await fetch(`${API_BASE}/configs`);
        if (resp.ok) {
          const data = await resp.json();
          setAvailableConfigs(data);
        }
      } catch (err) {
        console.error('Error fetching configs:', err);
      }
    };
    fetchConfigs();
  }, []);

  // When the selected ticket changes, auto-detect its tenant config
  useEffect(() => {
    if (!selectedTicket) {
      setTenantConfigContent(null);
      setActiveTenantPath('');
      return;
    }

    const tenantPath = selectedTicket.tenant_config || 'config/ejemploinfo.json';
    setActiveTenantPath(tenantPath);

    // Fetch the config content
    const filename = tenantPath.replace('config/', '');
    const fetchConfig = async () => {
      try {
        const resp = await fetch(`${API_BASE}/configs/${filename}`);
        if (resp.ok) {
          const data = await resp.json();
          setTenantConfigContent(data);
        }
      } catch (err) {
        console.error('Error fetching tenant config:', err);
      }
    };
    fetchConfig();
  }, [selectedTicket?.id, selectedTicket?.tenant_config]);

  useEffect(() => {
    fetchTickets();

    // Subscribe to real-time updates for all mensajes_entrantes changes
    pb.collection('mensajes_entrantes').subscribe('*', function (e) {
      const record = e.record;

      if (e.action === 'create' && record.estado === 'requiere_humano') {
        setTickets((prev) => [record, ...prev]);
        toast({
          title: 'Nuevo ticket',
          description: 'Se ha recibido un nuevo ticket que requiere atención humana.',
        });
      } else if (e.action === 'update') {
        if (record.estado === 'requiere_humano') {
          setTickets((prev) => {
            const exists = prev.find((t) => t.id === record.id);
            if (exists) return prev.map((t) => (t.id === record.id ? record : t));
            return [record, ...prev];
          });
          // Keep selectedTicket in sync with updated data
          setSelectedTicket((prev) => (prev?.id === record.id ? record : prev));
        } else {
          // Status changed away from requiere_humano — remove from queue
          setTickets((prev) => prev.filter((t) => t.id !== record.id));
          setSelectedTicket((prev) => (prev?.id === record.id ? null : prev));
        }
      } else if (e.action === 'delete') {
        setTickets((prev) => prev.filter((t) => t.id !== record.id));
        setSelectedTicket((prev) => (prev?.id === record.id ? null : prev));
      }
    });

    return () => {
      pb.collection('mensajes_entrantes').unsubscribe('*');
    };
  }, []);

  const fetchTickets = async () => {
    try {
      setIsLoading(true);
      const result = await pb.collection('mensajes_entrantes').getList(1, 50, {
        filter: 'estado="requiere_humano"',
        sort: '-created',
        $autoCancel: false,
      });
      setTickets(result.items);
    } catch (error) {
      console.error('Error fetching tickets:', error);
      toast({
        title: 'Error',
        description: 'No se pudieron cargar los tickets.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-screen bg-[#111111] flex flex-col font-sans selection:bg-[#00A4EF] selection:text-white overflow-hidden">
      <Header
        activeTenantPath={activeTenantPath}
        availableConfigs={availableConfigs}
      />

      <main className="flex-1 p-4 min-h-0 overflow-hidden">
        <div className="max-w-[1600px] mx-auto h-full">
          {/* 4-column grid: 1 col for left (25%), 3 cols for center+right (75%) */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-full overflow-hidden">
            {/* Left Column (25%) */}
            <div className="col-span-1 min-h-0 overflow-hidden">
              <TicketQueue
                tickets={tickets}
                selectedTicketId={selectedTicket?.id}
                onSelectTicket={setSelectedTicket}
                isLoading={isLoading}
              />
            </div>

            {/* Center & Right Columns (75%) */}
            <TicketDetail
              ticket={selectedTicket}
              draft={draft}
              setDraft={setDraft}
              tenantConfig={tenantConfigContent}
            />
          </div>
        </div>
      </main>
    </div>
  );
};

export default HermesDashboard;
