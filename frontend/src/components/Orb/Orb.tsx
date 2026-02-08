import { useEffect, useRef } from 'react';
import './Orb.css';

interface OrbProps {
  hue?: number;
  hoverIntensity?: number;
  rotateOnHover?: boolean;
  forceHoverState?: boolean;
  isAnimating?: boolean;
}

export default function Orb({
  hue = 240,
  hoverIntensity = 0.5,
  rotateOnHover = true,
  forceHoverState = false,
  isAnimating = false,
}: OrbProps) {
  const orbRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const orb = orbRef.current;
    if (!orb) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!rotateOnHover && !forceHoverState) return;

      const rect = orb.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = (e.clientX - centerX) * hoverIntensity * 0.01;
      const deltaY = (e.clientY - centerY) * hoverIntensity * 0.01;

      orb.style.setProperty('--rotate-x', `${-deltaY}deg`);
      orb.style.setProperty('--rotate-y', `${deltaX}deg`);
    };

    const handleMouseLeave = () => {
      if (!forceHoverState) {
        orb.style.setProperty('--rotate-x', '0deg');
        orb.style.setProperty('--rotate-y', '0deg');
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    orb.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      orb.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [hoverIntensity, rotateOnHover, forceHoverState]);

  return (
    <div
      ref={orbRef}
      className={`orb-container ${isAnimating ? 'orb-animating' : ''} ${forceHoverState ? 'orb-active' : ''}`}
      style={{ '--orb-hue': hue } as React.CSSProperties}
    >
      <div className="orb">
        <div className="orb-sphere">
          <div className="orb-glow"></div>
          <div className="orb-inner"></div>
          <div className="orb-shine"></div>
        </div>
        <div className="orb-shadow"></div>
      </div>

      {/* Pulse rings when animating */}
      {isAnimating && (
        <div className="orb-pulse-container">
          <div className="orb-pulse orb-pulse-1"></div>
          <div className="orb-pulse orb-pulse-2"></div>
          <div className="orb-pulse orb-pulse-3"></div>
        </div>
      )}
    </div>
  );
}
