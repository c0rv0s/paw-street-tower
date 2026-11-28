import React from 'react';

interface SparklineProps {
  data: number[];
  color: string;
  width?: number;
  height?: number;
  refLine?: number;
}

export const Sparkline: React.FC<SparklineProps> = React.memo(
  ({ data, color, width = 88, height = 24, refLine }) => {
    if (data.length < 2) return null;
    const min = Math.min(...data, refLine ?? Infinity);
    const max = Math.max(...data, refLine ?? -Infinity);
    const range = Math.max(0.01, max - min);

    const points = data
      .map((val, idx) => {
        const x = (idx / (data.length - 1)) * width;
        const y = height - ((val - min) / range) * (height - 4) - 2;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const refY =
      refLine !== undefined
        ? height - ((refLine - min) / range) * (height - 4) - 2
        : null;

    return (
      <svg width={width} height={height} className="sparkline">
        {refY !== null && (
          <line
            x1={0}
            y1={refY}
            x2={width}
            y2={refY}
            stroke="#475569"
            strokeDasharray="2 2"
            strokeWidth={1}
          />
        )}
        <polyline
          fill="none"
          stroke={color}
          strokeWidth={1.6}
          points={points}
        />
      </svg>
    );
  }
);
