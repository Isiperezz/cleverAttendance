
import React from 'react';
import { Package } from 'lucide-react';
import { motion } from 'framer-motion';

const OrderStatusCard = ({ data }) => {
  const steps = ['Confirmado', 'Preparando', 'Enviado', 'Entregado'];
  const currentStep = data?.step || 1;

  return (
    <div className="flex justify-start mb-4 w-full">
      <div className="bg-white border border-gray-200 rounded-xl p-4 w-full shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <div className="bg-blue-100 p-2 rounded-full text-blue-600">
            <Package size={20} />
          </div>
          <div>
            <h4 className="font-bold text-gray-900">Pedido #{data?.orderNumber || '---'}</h4>
            <p className="text-xs text-gray-500">{data?.status || 'Procesando'}</p>
          </div>
        </div>

        <div className="relative pt-2 pb-6">
          <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-gray-100">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${(currentStep / steps.length) * 100}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-blue-500"
            />
          </div>
          <div className="flex justify-between text-[10px] text-gray-400 px-1">
            {steps.map((step, idx) => (
              <span key={step} className={idx < currentStep ? 'text-blue-600 font-medium' : ''}>
                {step}
              </span>
            ))}
          </div>
        </div>

        {data?.estimatedDelivery && (
          <div className="mt-2 pt-3 border-t border-gray-100">
            <p className="text-xs text-gray-500">
              Entrega estimada: <span className="font-medium text-gray-800">{data.estimatedDelivery}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderStatusCard;
