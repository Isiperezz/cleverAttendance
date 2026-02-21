
import React from 'react';

const ResponseCard = ({ content, isLoading }) => {
  return (
    <div className="response-card-container w-full flex justify-center mt-6 animate-fade-in">
      <div className="bg-[#111111] border border-[#FFD700] rounded-xl p-5 max-w-[600px] w-full">
        {isLoading ? (
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 bg-[#FFD700] rounded-full animate-pulse-dot"></div>
            <div className="w-2 h-2 bg-[#FFD700] rounded-full animate-pulse-dot" style={{ animationDelay: '0.2s' }}></div>
            <div className="w-2 h-2 bg-[#FFD700] rounded-full animate-pulse-dot" style={{ animationDelay: '0.4s' }}></div>
            <span className="text-white text-sm ml-2">Esperando respuesta...</span>
          </div>
        ) : (
          <p className="text-white text-sm leading-relaxed whitespace-pre-wrap">
            {content}
          </p>
        )}
      </div>

      <style>{`
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes pulse-dot {
          0%, 100% {
            opacity: 0.3;
            transform: scale(0.8);
          }
          50% {
            opacity: 1;
            transform: scale(1.2);
          }
        }

        .animate-fade-in {
          animation: fade-in 0.3s ease-in;
        }

        .animate-pulse-dot {
          animation: pulse-dot 1.5s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

export default ResponseCard;
