
import React from 'react';
import { Activity } from 'lucide-react';

const StatusCard = ({ data }) => {
  const steps = data?.steps || ['Paso 1', 'Paso 2', 'Paso 3', 'Paso 4'];
  const currentStep = data?.step || 1;

  return (
    <div className="w-full max-w-[600px] mx-auto bg-secondary-bg border border-border-subtle rounded-2xl p-6 animate-fade-in-up my-8 shadow-xl">
      <div className="flex items-center gap-4 mb-6">
        <div className="w-2.5 h-2.5 rounded-full bg-ms-green shadow-[0_0_8px_rgba(127,186,0,0.6)] flex-shrink-0"></div>
        <div className="text-ms-blue flex-shrink-0">
          <Activity size={24} strokeWidth={2} />
        </div>
        <div>
          <h3 className="text-xl font-semibold text-text-primary tracking-tight">{data?.title || 'Estado de Solicitud'}</h3>
          <p className="text-sm text-text-secondary mt-0.5">{data?.status || 'Procesando'}</p>
        </div>
      </div>

      <div className="relative pt-2 pb-6">
        <div className="overflow-hidden h-1.5 mb-4 flex bg-primary-bg rounded-full">
          <div 
            style={{ width: `${(currentStep / steps.length) * 100}%` }}
            className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-ms-blue transition-all duration-1000 ease-out rounded-full"
          />
        </div>
        <div className="flex justify-between text-xs text-text-secondary px-1 absolute w-full">
          {steps.map((step, idx) => (
            <span key={step} className={`transition-colors duration-300 ${idx < currentStep ? 'text-ms-blue font-medium' : ''}`}>
              {step}
            </span>
          ))}
        </div>
      </div>

      {data?.detail && (
        <div className="mt-4 pt-4 border-t border-border-subtle">
          <p className="text-sm text-text-secondary leading-relaxed">{data.detail}</p>
        </div>
      )}
    </div>
  );
};

export default StatusCard;
