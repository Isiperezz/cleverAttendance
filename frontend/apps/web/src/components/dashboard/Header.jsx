
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LayoutDashboard, Building2 } from 'lucide-react';

/**
 * Header — dashboard top bar with back navigation and active company indicator.
 *
 * Props:
 *   activeTenantPath  — config path of the currently viewed ticket's company (e.g. 'config/ejemploinfo.json')
 *   availableConfigs  — array of {filename, path, empresa, sector} from the API
 */
const Header = ({ activeTenantPath, availableConfigs }) => {
  const activeConfig = availableConfigs?.find((c) => c.path === activeTenantPath);
  const companyName = activeConfig?.empresa || '';
  const companySector = activeConfig?.sector || '';

  return (
    <header className="bg-[#111111] text-white px-6 py-4 border-b border-[#3E3E42] flex items-center justify-between sticky top-0 z-10">
      <div className="flex items-center gap-4">
        <Link 
          to="/" 
          className="p-2 hover:bg-[#252526] rounded-lg transition-colors text-[#AAAAAA] hover:text-white"
          title="Volver al Hub"
        >
          <ArrowLeft size={20} />
        </Link>
        <div className="flex items-center gap-3">
          <div className="bg-[#00A4EF]/20 p-2 rounded-lg">
            <LayoutDashboard size={20} className="text-[#00A4EF]" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Hermes Copilot Dashboard</h1>
        </div>
      </div>
      <div className="flex items-center gap-4">
        {/* Active company indicator */}
        {companyName && (
          <div className="flex items-center gap-2 bg-[#252526] px-3 py-1.5 rounded-lg border border-[#3E3E42]">
            <Building2 size={14} className="text-[#7FBA00]" />
            <div className="flex flex-col">
              <span className="text-sm font-medium text-white leading-tight">{companyName}</span>
              {companySector && (
                <span className="text-[10px] text-[#AAAAAA] leading-tight">{companySector}</span>
              )}
            </div>
          </div>
        )}
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-[#7FBA00] shadow-[0_0_8px_rgba(127,186,0,0.6)]"></div>
          <span className="text-sm text-[#AAAAAA]">Sistema Activo</span>
        </div>
      </div>
    </header>
  );
};

export default Header;
