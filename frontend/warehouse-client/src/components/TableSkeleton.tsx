import React from 'react';

interface TableSkeletonProps {
  rows?: number;
}

const TableSkeleton: React.FC<TableSkeletonProps> = ({ rows = 10 }) => {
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
            gap: '1.5rem' 
          }}
        >
          <div style={{ height: '14px', background: 'rgba(226, 232, 240, 0.4)', borderRadius: '4px', flex: 2 }}></div>
          <div style={{ height: '14px', background: 'rgba(226, 232, 240, 0.4)', borderRadius: '4px', flex: 1 }}></div>
          <div style={{ height: '14px', background: 'rgba(226, 232, 240, 0.4)', borderRadius: '4px', flex: 1 }}></div>
        </div>
      ))}
    </div>
  );
};

export default TableSkeleton;
