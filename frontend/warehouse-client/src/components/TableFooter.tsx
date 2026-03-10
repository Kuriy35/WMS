import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Layers } from 'lucide-react';

interface TableFooterProps {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  compact?: boolean; // Kept for API compatibility but styles will enforce an inline single row
  itemLabel?: string;
  pageSizeLabel?: string;
}

export default function TableFooter({
  page,
  pageSize = 10,
  totalCount,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  compact = false,
  itemLabel = 'записів',
  pageSizeLabel = 'Показати по'
}: TableFooterProps) {
  const totalPages = Math.ceil(totalCount / pageSize);
  if (totalPages <= 0 && totalCount === 0) return null;

  const startIdx = (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, totalCount);

  // Calculate visible page numbers
  const getVisiblePages = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (page <= 4) {
        pages.push(1, 2, 3, 4, 5, '...', totalPages);
      } else if (page >= totalPages - 3) {
        pages.push(1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, '...', page - 1, page, page + 1, '...', totalPages);
      }
    }
    return pages;
  };

  return (
    <div 
      className="pagination-footer" 
      style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        padding: '0.75rem 1.5rem', 
        borderTop: '1px solid #f1f5f9',
        flexWrap: 'nowrap',
        color: '#475569', // text-slate-600
        background: '#fff',
        fontSize: '0.75rem',
        gap: '1rem',
        overflow: 'hidden'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap' }}>
           <span style={{ color: '#64748b' }}>
             Показано <span style={{ fontWeight: 600, color: '#1e293b' }}>{startIdx}</span>-
             <span style={{ fontWeight: 600, color: '#1e293b' }}>{endIdx}</span> з 
             <span style={{ fontWeight: 600, color: '#1e293b', marginLeft: '3px' }}>{totalCount.toLocaleString()}</span> {itemLabel}
           </span>
        </div>
        
        {onPageSizeChange && !compact && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap' }}>
            <span style={{ color: '#94a3b8', textTransform: 'uppercase', fontSize: '9px', letterSpacing: '0.05em', fontWeight: 700 }}>{pageSizeLabel}</span>
            <select 
              className="filter-input"
              value={pageSize} 
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              style={{ width: 'auto', height: '28px', padding: '0 0.5rem', fontSize: '0.75rem', fontWeight: 600, border: '1px solid #e2e8f0', background: '#f8fafc' }}
            >
              {pageSizeOptions.map(size => (
                <option key={size} value={size}>{size} / стор.</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
        <button 
          type="button"
          className="pagination-btn" 
          onClick={(e) => { e.preventDefault(); onPageChange(1); }} 
          disabled={page <= 1}
          style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px', border: '1px solid #e2e8f0', background: '#fff', color: page <= 1 ? '#cbd5e1' : '#64748b' }}
        >
          <ChevronsLeft size={14} />
        </button>
        <button 
          type="button"
          className="pagination-btn" 
          onClick={(e) => { e.preventDefault(); onPageChange(page - 1); }} 
          disabled={page <= 1}
          style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px', border: '1px solid #e2e8f0', background: '#fff', color: page <= 1 ? '#cbd5e1' : '#64748b', marginRight: '0.25rem' }}
        >
          <ChevronLeft size={14} />
        </button>
        
        {getVisiblePages().map((p, idx) => (
          p === '...' ? (
            <span key={`dots-${idx}`} style={{ padding: '0 0.25rem', color: '#94a3b8' }}>...</span>
          ) : (
            <button
              type="button"
              key={`page-${p}`}
              onClick={(e) => { e.preventDefault(); onPageChange(Number(p)); }}
              style={{
                width: '28px',
                height: '28px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '4px',
                fontSize: '0.75rem',
                fontWeight: 600,
                border: Number(p) === page ? 'none' : '1px solid #e2e8f0',
                background: Number(p) === page ? '#1e293b' : '#fff', // bg-slate-800 for active
                color: Number(p) === page ? '#fff' : '#64748b',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              {p}
            </button>
          )
        ))}

        <button 
          type="button"
          className="pagination-btn" 
          onClick={(e) => { e.preventDefault(); onPageChange(page + 1); }} 
          disabled={page >= totalPages}
          style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px', border: '1px solid #e2e8f0', background: '#fff', color: page >= totalPages ? '#cbd5e1' : '#64748b', marginLeft: '0.25rem' }}
        >
          <ChevronRight size={14} />
        </button>
        <button 
          type="button"
          className="pagination-btn" 
          onClick={(e) => { e.preventDefault(); onPageChange(totalPages); }} 
          disabled={page >= totalPages}
          style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px', border: '1px solid #e2e8f0', background: '#fff', color: page >= totalPages ? '#cbd5e1' : '#64748b', marginLeft: '0.25rem' }}
        >
          <ChevronsRight size={14} />
        </button>
      </div>
    </div>
  );
}
