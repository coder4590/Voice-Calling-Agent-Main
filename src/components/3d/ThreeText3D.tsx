import React, { useRef, useState } from 'react';

interface ThreeText3DProps {
  text: string;
  subtext?: string;
  badge?: string;
  gradient?: string;
  className?: string;
}

export const ThreeText3D: React.FC<ThreeText3DProps> = ({
  text,
  subtext,
  badge,
  gradient = 'from-white via-slate-100 to-slate-400',
  className = '',
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;

    setRotateX((-y / rect.height) * 15);
    setRotateY((x / rect.width) * 15);
  };

  const handleMouseLeave = () => {
    setRotateX(0);
    setRotateY(0);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        perspective: 1000,
      }}
      className={`relative inline-block transition-transform duration-200 ease-out ${className}`}
    >
      <div
        style={{
          transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(20px)`,
          transformStyle: 'preserve-3d',
        }}
        className="transition-transform duration-100 ease-out"
      >
        {/* Optional Holographic Badge */}
        {badge && (
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-400 text-xs font-black tracking-widest uppercase mb-4 shadow-[0_0_15px_rgba(139,92,246,0.25)]">
            <span className="w-2 h-2 rounded-full bg-violet-400 animate-ping" />
            {badge}
          </div>
        )}

        {/* 3D Volumetric Display Heading */}
        <h1
          className={`text-4xl sm:text-6xl md:text-7xl font-black tracking-tight leading-none bg-gradient-to-r ${gradient} bg-clip-text text-transparent filter drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)]`}
          style={{
            textShadow: '0 0 30px rgba(139, 92, 246, 0.3)',
          }}
        >
          {text}
        </h1>

        {/* Optional Subtext */}
        {subtext && (
          <p className="mt-4 text-slate-400 text-base sm:text-xl max-w-3xl font-medium leading-relaxed">
            {subtext}
          </p>
        )}
      </div>
    </div>
  );
};
