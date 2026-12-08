'use client';

import { Component, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import supportsWebGL from '@/components/three/supportsWebGL';

function Orb() {
  const meshRef = useRef(null);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    meshRef.current.rotation.y = clock.elapsedTime * 0.35;
  });

  return (
    <mesh ref={meshRef} scale={0.78}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial color="#f97316" emissive="#9a3412" emissiveIntensity={0.65} metalness={0.45} roughness={0.28} />
    </mesh>
  );
}

class SceneBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function DashboardOrb() {
  const reduced = useReducedMotion();
  const [desktop, setDesktop] = useState(false);
  const [webgl, setWebgl] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)');
    const update = () => {
      setDesktop(query.matches);
      setWebgl(query.matches && supportsWebGL());
    };
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const update = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', update);
    update();
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  const fallback = <div className="h-10 w-10 rounded-full bg-gradient-to-br from-ember-300 via-ember-500 to-ember-700 shadow-[0_0_28px_rgba(249,115,22,0.35)]" />;
  if (reduced || !desktop || !webgl) return fallback;
  return (
    <div className="h-14 w-14" aria-hidden="true">
      <SceneBoundary fallback={fallback}>
        <Canvas dpr={[1, 1.5]} frameloop={visible ? 'always' : 'never'} camera={{ position: [0, 0, 3.2], fov: 40 }} gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}>
          <ambientLight intensity={0.7} />
          <pointLight position={[2, 2, 3]} color="#fdba74" intensity={3} />
          <Orb />
        </Canvas>
      </SceneBoundary>
    </div>
  );
}
