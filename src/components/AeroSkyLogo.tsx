import React from 'react';

interface AeroSkyLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export const AeroSkyLogo: React.FC<AeroSkyLogoProps> = ({
  size = 38,
  showWordmark = false,
  className = '',
}) => {
  if (showWordmark) {
    return (
      <img
        src="/assets/logo.png"
        alt="AeroSky"
        style={{ height: size }}
        className={`w-auto object-contain shrink-0 select-none ${className}`}
      />
    );
  }

  return (
    <img
      src="/assets/aerosky-mark.png"
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`object-contain shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
};

export default AeroSkyLogo;
