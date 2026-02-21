
import React from 'react';
import { FileText } from 'lucide-react';

const InfoCard = ({ data }) => {
  return (
    <div className="w-full max-w-[600px] mx-auto bg-secondary-bg border border-border-subtle rounded-2xl p-6 animate-fade-in-up my-8 shadow-xl">
      <div className="flex items-center gap-4 mb-6 pb-4 border-b border-border-subtle">
        <div className="w-2.5 h-2.5 rounded-full bg-ms-blue shadow-[0_0_8px_rgba(0,164,239,0.6)] flex-shrink-0"></div>
        <FileText size={24} strokeWidth={2} className="text-ms-blue flex-shrink-0" />
        <h3 className="text-xl font-semibold text-text-primary tracking-tight">{data?.title || 'Información Detallada'}</h3>
      </div>
      
      <div>
        <dl className="space-y-4">
          {data?.items?.map((item, idx) => (
            <div key={idx} className="flex flex-col sm:flex-row sm:justify-between sm:items-center">
              <dt className="text-sm font-medium text-text-secondary mb-1 sm:mb-0">{item.label}</dt>
              <dd className="text-sm text-text-primary font-medium text-left sm:text-right">{item.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
};

export default InfoCard;
