import React, { useState } from 'react';

const InputBar = ({ onSubmit, disabled }) => {
  const [value, setValue] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (value.trim() && !disabled) {
      onSubmit(value.trim());
      setValue('');
    }
  };

  return (
    <form 
      onSubmit={handleSubmit} 
      className="w-full max-w-[600px] mx-auto relative group"
    >

      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={disabled}
        placeholder="¿En qué puedo ayudarte?"
        className="w-full bg-secondary-bg/90 backdrop-blur-md border-b-2 border-transparent text-text-primary text-[18px] py-4 px-6 rounded-lg focus:outline-none focus:border-ms-blue transition-all duration-300 placeholder-[#A0A0A0] disabled:opacity-50 font-normal shadow-lg focus:shadow-[0_4px_20px_rgba(0,164,239,0.15)]"
        autoFocus
      />
    </form>
  );
};

export default InputBar;