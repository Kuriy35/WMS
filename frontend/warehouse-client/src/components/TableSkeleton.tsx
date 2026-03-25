import React from 'react';

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
}

const TableSkeleton: React.FC<TableSkeletonProps> = ({ rows = 10, columns = 5 }) => {
  return (
    <div style={{ width: '100%', padding: '0' }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div 
          key={i} 
          className="skeleton-row" 
          style={{ 
            display: 'flex', 
            alignItems: 'center', 
            padding: '0 1rem', 
            gap: '1.5rem',
            height: '64px', // Taller to match the new document row height with subtext
            borderBottom: '1px solid #f1f5f9'
          }}
        >
          {Array.from({ length: columns }).map((_, j) => (
            <div 
              key={j}
              style={{ 
                height: '14px', 
                background: 'rgba(226, 232, 240, 0.4)', 
                borderRadius: '4px', 
                flex: j === 0 ? 3 : 1 // First column (Document Type) is wider
              }}
            ></div>
          ))}
        </div>
      ))}
    </div>
  );
};

export default TableSkeleton;
