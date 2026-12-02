import React from 'react';
import { LiquidMetalButton } from './liquid-metal-button';

export function LiquidMetalButtonDemo() {
  return (
    <div className="flex flex-col items-center justify-center gap-8 p-8 bg-zinc-950/80 rounded-2xl border border-zinc-800">
      <div className="text-center space-y-1">
        <h3 className="text-base font-semibold text-zinc-200">Liquid Metal Button</h3>
        <p className="text-xs text-zinc-400">Interactive WebGL shader-powered buttons with chrome ripple effect</p>
      </div>
      <div className="flex items-center gap-6">
        <LiquidMetalButton label="Get Started" onClick={() => console.log('Get Started clicked')} />
        <LiquidMetalButton label="Analyze Game" onClick={() => console.log('Analyze clicked')} />
        <LiquidMetalButton viewMode="icon" onClick={() => console.log('Icon clicked')} />
      </div>
    </div>
  );
}

export default LiquidMetalButtonDemo;
