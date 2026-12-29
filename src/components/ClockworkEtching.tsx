import React from 'react';

export const ClockworkEtching: React.FC<{ light?: boolean; className?: string }> = ({ light, className }) => {
  const stroke = light ? '#9a7846' : '#c7d8e8';
  return (
    <svg viewBox="0 0 260 260" fill="none" className={className} aria-hidden="true">
      <g stroke={stroke} strokeWidth="1.2" opacity="0.85">
        {/* Large clockwork ring */}
        <circle cx="95" cy="145" r="76" strokeDasharray="5 4" />
        <circle cx="95" cy="145" r="62" />
        <circle cx="95" cy="145" r="22" />
        {Array.from({ length: 16 }).map((_, i) => {
          const a = (i * Math.PI * 2) / 16;
          const x1 = 95 + Math.cos(a) * 76;
          const y1 = 145 + Math.sin(a) * 76;
          const x2 = 95 + Math.cos(a) * 85;
          const y2 = 145 + Math.sin(a) * 85;
          return <line key={`t1-${i}`} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="3.2" />;
        })}
        {Array.from({ length: 6 }).map((_, i) => {
          const a = (i * Math.PI * 2) / 6;
          return (
            <line
              key={`s1-${i}`}
              x1={95 + Math.cos(a) * 22}
              y1={145 + Math.sin(a) * 22}
              x2={95 + Math.cos(a) * 62}
              y2={145 + Math.sin(a) * 62}
            />
          );
        })}

        {/* Upper secondary gear */}
        <circle cx="182" cy="72" r="40" />
        <circle cx="182" cy="72" r="30" strokeDasharray="3 3" />
        <circle cx="182" cy="72" r="12" />
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i * Math.PI * 2) / 12;
          return (
            <line
              key={`t2-${i}`}
              x1={182 + Math.cos(a) * 40}
              y1={72 + Math.sin(a) * 40}
              x2={182 + Math.cos(a) * 46}
              y2={72 + Math.sin(a) * 46}
              strokeWidth="2.8"
            />
          );
        })}

        {/* Small accent escapement gear */}
        <circle cx="204" cy="178" r="24" />
        <circle cx="204" cy="178" r="8" />
        <line x1="20" y1="145" x2="245" y2="145" strokeDasharray="2 6" opacity="0.55" />
        <line x1="95" y1="20" x2="95" y2="245" strokeDasharray="2 6" opacity="0.55" />
      </g>
    </svg>
  );
};
