import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  volume: number;
  active: boolean;
}

const Visualizer: React.FC<VisualizerProps> = ({ volume, active }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let tick = 0;

    const render = () => {
      tick++;
      const width = canvas.width;
      const height = canvas.height;
      const centerY = height / 2;

      ctx.clearRect(0, 0, width, height);
      
      // Base color
      ctx.lineWidth = 2;
      ctx.strokeStyle = active ? '#3b82f6' : '#4b5563'; // Blue if active, gray if idle
      
      ctx.beginPath();
      
      // Draw wave
      const amplitude = active ? Math.min(volume * 2, 50) + 10 : 2; // Dynamic amplitude
      const frequency = 0.05;

      for (let x = 0; x < width; x++) {
        const y = centerY + Math.sin(x * frequency + tick * 0.1) * amplitude * Math.sin(x / width * Math.PI);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      
      ctx.stroke();

      // Mirror wave for effect
      ctx.beginPath();
      ctx.strokeStyle = active ? 'rgba(59, 130, 246, 0.3)' : 'rgba(75, 85, 99, 0.3)';
      for (let x = 0; x < width; x++) {
        const y = centerY - Math.sin(x * frequency + tick * 0.1) * amplitude * Math.sin(x / width * Math.PI);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationId);
  }, [volume, active]);

  return (
    <canvas 
      ref={canvasRef} 
      width={600} 
      height={200} 
      className="w-full h-48 md:h-64 rounded-xl bg-gray-900/50 backdrop-blur-sm border border-gray-800"
    />
  );
};

export default Visualizer;