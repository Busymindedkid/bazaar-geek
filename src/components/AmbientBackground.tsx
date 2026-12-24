import type { ReactNode } from 'react';

interface AmbientBackgroundProps {
  children: ReactNode;
}

export function AmbientBackground({ children }: AmbientBackgroundProps) {
  return (
    <div className="bg-mesh-bazaar relative min-h-screen w-full overflow-x-clip">
      {/* Subtle static ambient blooms mimicking the reference image */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-24 right-[6%] h-[460px] w-[520px] rounded-full opacity-55 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(137, 211, 255, 0.78) 0%, rgba(182, 228, 255, 0) 72%)',
          }}
        />
        <div
          className="absolute -bottom-28 -left-16 h-[430px] w-[480px] rounded-full opacity-55 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(164, 202, 255, 0.76) 0%, rgba(206, 227, 255, 0) 72%)',
          }}
        />
        <div
          className="absolute top-[30%] left-[22%] h-[320px] w-[420px] rounded-full opacity-55 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0) 75%)',
          }}
        />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">{children}</div>
    </div>
  );
}
