import { useEffect, useRef } from 'react';
import './InteractiveBackdrop.scss';

/**
 * Interactive architectural dot-grid & spotlight backdrop.
 * Uses direct CSS custom properties + requestAnimationFrame lerp (zero React re-renders)
 * for silky 60fps cursor tracking, and gracefully disables on touch/reduced-motion devices.
 */
const InteractiveBackdrop = () => {
  const layerRef = useRef(null);

  useEffect(() => {
    const el = layerRef.current;
    if (!el || typeof window === 'undefined') return;

    // Respect reduced motion and skip on coarse-pointer (touch) devices
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    if (prefersReducedMotion || isTouchDevice) return;

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let currentX = targetX;
    let currentY = targetY;
    let rafId = null;
    let isInside = false;

    const animate = () => {
      // Smooth spring-like lerp toward pointer position
      currentX += (targetX - currentX) * 0.14;
      currentY += (targetY - currentY) * 0.14;

      el.style.setProperty('--cursor-x', `${currentX.toFixed(1)}px`);
      el.style.setProperty('--cursor-y', `${currentY.toFixed(1)}px`);

      const dx = Math.abs(targetX - currentX);
      const dy = Math.abs(targetY - currentY);

      if (dx > 0.25 || dy > 0.25) {
        rafId = window.requestAnimationFrame(animate);
      } else {
        rafId = null;
      }
    };

    const startLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const handlePointerMove = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!isInside) {
        isInside = true;
        // Snap immediately on first entry so the highlight doesn't sweep across from center
        currentX = targetX;
        currentY = targetY;
        el.style.setProperty('--cursor-x', `${currentX}px`);
        el.style.setProperty('--cursor-y', `${currentY}px`);
        el.setAttribute('data-active', 'true');
      }
      startLoop();
    };

    const handlePointerLeave = () => {
      isInside = false;
      el.setAttribute('data-active', 'false');
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    window.addEventListener('blur', handlePointerLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('blur', handlePointerLeave);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <div
      ref={layerRef}
      className="interactive-backdrop"
      data-active="false"
      aria-hidden="true"
    >
      {/* Revealed crisp architectural grid lines around cursor */}
      <div className="backdrop-grid-reveal" />
      {/* Illuminated dot intersections around cursor */}
      <div className="backdrop-dots-reveal" />
      {/* Subtle warm CTU burgundy atmospheric wash around cursor */}
      <div className="backdrop-spotlight" />
    </div>
  );
};

export default InteractiveBackdrop;
