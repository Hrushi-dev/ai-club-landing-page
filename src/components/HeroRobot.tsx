import { createElement, useEffect, useState } from 'react';

/** The interactive 3D robot from the FinIntelX login page (a Spline scene; its head follows the cursor). */
const ROBOT_SCENE = 'https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode';

export function HeroRobot({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    // Load the 3D runtime only after the page has painted, so the hero stays fast.
    const id = window.setTimeout(() => {
      import('@splinetool/viewer').then(() => active && setReady(true)).catch(() => {});
    }, 600);
    return () => {
      active = false;
      window.clearTimeout(id);
    };
  }, []);

  if (!ready) return null;
  return createElement('spline-viewer', {
    url: ROBOT_SCENE,
    'loading-anim-type': 'none',
    className,
    style,
  });
}
