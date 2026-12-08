'use client';

import { Component, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import { useReducedMotion } from 'framer-motion';
import supportsWebGL from '@/components/three/supportsWebGL';

function StaticLogo() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/logo-icon.png" alt="KotliMenu logo" className="h-44 w-44 object-contain" />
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

function MenuPlate() {
  const group = useRef(null);
  useFrame(({ pointer }) => {
    if (!group.current) return;
    group.current.rotation.y += 0.003;
    group.current.rotation.x += (pointer.y * 0.16 - group.current.rotation.x) * 0.035;
    group.current.rotation.z += (-pointer.x * 0.12 - group.current.rotation.z) * 0.035;
  });

  return (
    <Float speed={1.1} rotationIntensity={0.06} floatIntensity={0.18}>
      <group ref={group} rotation={[0.2, 0.1, -0.15]}>
        <mesh position={[0, -0.13, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.18, 1.28, 0.16, 48]} />
          <meshStandardMaterial color="#eee5d9" metalness={0.18} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.025, 0]}>
          <torusGeometry args={[0.92, 0.035, 8, 48]} />
          <meshStandardMaterial color="#f97316" emissive="#9a3412" emissiveIntensity={0.45} metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.82, 0.88, 0.035, 48]} />
          <meshStandardMaterial color="#241b15" roughness={0.38} />
        </mesh>
        {[
          [-0.38, 0.15, 0.2, 0.18],
          [0.17, 0.18, 0.3, 0.13],
          [0.38, 0.14, -0.25, 0.1],
          [-0.08, 0.14, -0.34, 0.12],
        ].map(([x, y, z, size], index) => (
          <mesh key={index} position={[x, y, z]} castShadow>
            <sphereGeometry args={[size, 12, 10]} />
            <meshStandardMaterial color={index % 2 ? '#fbbf24' : '#f97316'} roughness={0.34} />
          </mesh>
        ))}
        <mesh position={[0.03, 0.12, -0.05]}>
          <torusGeometry args={[0.48, 0.018, 6, 40]} />
          <meshStandardMaterial color="#fdba74" emissive="#f97316" emissiveIntensity={0.35} />
        </mesh>
      </group>
    </Float>
  );
}

function SceneCanvas() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const updateVisibility = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', updateVisibility);
    updateVisibility();
    return () => document.removeEventListener('visibilitychange', updateVisibility);
  }, []);

  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={visible ? 'always' : 'never'}
      camera={{ position: [0, 0, 4.2], fov: 38 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      shadows
    >
      <ambientLight intensity={0.75} />
      <directionalLight position={[3, 4, 4]} intensity={1.4} castShadow />
      <pointLight position={[-3, 1, 2]} color="#f97316" intensity={3} distance={8} />
      <MenuPlate />
    </Canvas>
  );
}

export default function HeroScene() {
  const reduced = useReducedMotion();
  const [desktop, setDesktop] = useState(false);
  const [webgl, setWebgl] = useState(false);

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

  if (reduced || !desktop || !webgl) return <StaticLogo />;
  return (
    <div className="h-56 w-full max-w-sm" aria-label="Floating 3D menu plate" role="img">
      <SceneBoundary fallback={<StaticLogo />}>
        <SceneCanvas />
      </SceneBoundary>
    </div>
  );
}
