
import React from 'react';

const ThinkingIndicator = () => {
  return (
    <div className="flex items-center justify-center gap-3 py-12 w-full max-w-[600px] mx-auto animate-fade-in-up my-8">
      <div className="w-2.5 h-2.5 rounded-full bg-ms-blue animate-pulse-ms-blue" style={{ animationDelay: '0s' }}></div>
      <div className="w-2.5 h-2.5 rounded-full bg-ms-blue animate-pulse-ms-blue" style={{ animationDelay: '0.15s' }}></div>
      <div className="w-2.5 h-2.5 rounded-full bg-ms-blue animate-pulse-ms-blue" style={{ animationDelay: '0.3s' }}></div>
    </div>
  );
};

export default ThinkingIndicator;
