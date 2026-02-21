
import React from 'react';
import { XCircle } from 'lucide-react';

const CancellationCard = ({ data }) => {
  return (
    <div className="flex justify-start mb-4 w-full">
      <div className="bg-white border border-red-100 rounded-xl p-4 w-full shadow-sm">
        <div className="flex items-center gap-3 mb-3">
          <div className="bg-red-100 p-2 rounded-full text-red-500">
            <XCircle size={20} />
          </div>
          <div>
            <h4 className="font-bold text-red-600">Pedido Cancelado</h4>
            <p className="text-xs text-gray-500">#{data?.orderNumber || '---'}</p>
          </div>
        </div>
        
        <div className="bg-gray-50 p-3 rounded-lg mb-4">
          <p className="text-xs text-gray-600">
            <span className="font-medium">Motivo:</span> {data?.reason || 'No especificado'}
          </p>
        </div>

        <button className="w-full py-2 px-4 bg-white border border-gray-200 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors">
          Ver opciones de reembolso
        </button>
      </div>
    </div>
  );
};

export default CancellationCard;
