import React, { ReactNode, useEffect } from 'react';
import { X, SlidersHorizontal, Trash2, CheckCircle2 } from 'lucide-react';

interface FilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onReset?: () => void;
  title?: string;
  children: ReactNode;
}

export default function FilterDrawer({ isOpen, onClose, onReset, title = 'Filtering Criteria', children }: FilterDrawerProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  return (
    <>
      <div 
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.5)',
          backdropFilter: 'blur(8px)',
          opacity: isOpen ? 1 : 0, pointerEvents: isOpen ? 'auto' : 'none',
          transition: 'opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1)', zIndex: 999
        }}
      />
      <div 
        style={{
          position: 'fixed', top: '1rem', right: isOpen ? '1rem' : '-440px', bottom: '1rem', width: '400px',
          backgroundColor: '#f8fafc', border: '1px solid var(--border)', borderRadius: '24px',
          boxShadow: 'var(--shadow-sm)', zIndex: 1000,
          transition: 'right 0.4s cubic-bezier(0.16, 1, 0.3, 1)', display: 'flex', flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
        <div style={{ padding: '2.5rem 2rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
             <SlidersHorizontal size={20} style={{ color: '#1e293b' }} />
             <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 950, color: '#1e293b', letterSpacing: '-0.5px' }}>{title}</h3>
          </div>
          <button onClick={onClose} className="btn-icon-sm" style={{ background: 'var(--bg-muted)', border: 'none', cursor: 'pointer', borderRadius: '50%', color: 'var(--text-muted)' }}>
            <X size={20} />
          </button>
        </div>
        
        <div style={{ padding: '2.5rem 2rem', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {children}
        </div>
        
        <div style={{ padding: '2rem', borderTop: '1px solid var(--border)', display: 'flex', gap: '1rem', background: '#fff' }}>
          {onReset && (
            <button className="btn" onClick={onReset} style={{ flex: 1, height: '52px', fontWeight: 900, background: '#fff', border: '1px solid #cbd5e1', color: '#475569' }}>
               <Trash2 size={18} /> CLEAR
            </button>
          )}
          <button className="btn" onClick={onClose} style={{ flex: 2, height: '52px', fontWeight: 900, background: '#1e293b', color: '#fff' }} onMouseOver={e => e.currentTarget.style.background = '#0f172a'} onMouseOut={e => e.currentTarget.style.background = '#1e293b'}>
             <CheckCircle2 size={18} /> APPLY PROTOCOL
          </button>
        </div>
      </div>
    </>
  );
}
