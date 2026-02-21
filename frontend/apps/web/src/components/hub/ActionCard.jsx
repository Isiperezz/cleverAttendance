
import React from 'react';
import { AlertTriangle, CheckCircle, Info } from 'lucide-react';

const ActionCard = ({ data }) => {
  const getIcon = () => {
    switch (data?.icon) {
      case 'alert': return <AlertTriangle size={28} strokeWidth={2} className="text-ms-red" />;
      case 'check': return <CheckCircle size={28} strokeWidth={2} className="text-ms-green" />;
      default: return <Info size={28} strokeWidth={2} className="text-ms-blue" />;
    }
  };

  const getDotColor = () => {
    switch (data?.icon) {
      case 'alert': return 'bg-ms-red shadow-[0_0_8px_rgba(242,80,34,0.6)]';
      case 'check': return 'bg-ms-green shadow-[0_0_8px_rgba(127,186,0,0.6)]';
      default: return 'bg-ms-blue shadow-[0_0_8px_rgba(0,164,239,0.6)]';
    }
  };

  return (
    <div className="w-full max-w-[600px] mx-auto bg-secondary-bg border border-border-subtle rounded-2xl p-6 animate-fade-in-up my-8 shadow-xl">
      <div className="flex items-start gap-4 mb-6">
        <div className={`w-2.5 h-2.5 rounded-full mt-2 flex-shrink-0 ${getDotColor()}`}></div>
        <div className="flex-shrink-0 mt-0.5">
          {getIcon()}
        </div>
        <div>
          <h3 className="text-xl font-semibold text-text-primary mb-2 tracking-tight">{data?.title || 'Acción Requerida'}</h3>
          <p className="text-text-secondary text-sm leading-relaxed">
            {data?.summary || 'Por favor revisa la información y toma una decisión.'}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mt-6 pt-6 border-t border-border-subtle">
        {data?.buttons?.map((btn, idx) => (
          <button
            key={idx}
            className={`px-6 py-2.5 rounded-lg font-medium text-sm transition-all duration-200 flex-1 sm:flex-none ${
              btn.primary 
                ? 'bg-ms-blue text-white hover:bg-[#008AC9] shadow-md' 
                : 'bg-transparent border border-border-subtle text-text-primary hover:bg-border-subtle'
            }`}
            onClick={() => console.log(`Action triggered: ${btn.action}`)}
          >
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default ActionCard;
