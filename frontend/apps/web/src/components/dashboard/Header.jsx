
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LayoutDashboard } from 'lucide-react';

const Header = () => {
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
      <div className="flex items-center gap-3">
        <div className="w-2 h-2 rounded-full bg-[#7FBA00] shadow-[0_0_8px_rgba(127,186,0,0.6)]"></div>
        <span className="text-sm text-[#AAAAAA]">Sistema Activo</span>
      </div>
    </header>
  );
};

export default Header;
