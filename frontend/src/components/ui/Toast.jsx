import React from 'react';
import { ShieldAlert } from 'lucide-react';

export const Toast = ({
  message,
  timestamp,
  onClose,
  style = {},
  ...props
}) => {
  return (
    <div
      className="toast-message glass-panel animate-slide-in-right"
      style={{
        display: 'flex',
        gap: '12px',
        padding: '16px',
        borderRadius: '12px',
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-hover)',
        width: '320px',
        alignItems: 'flex-start',
        position: 'relative',
        ...style
      }}
      {...props}
    >
      <ShieldAlert
        className="toast-icon text-gradient"
        size={20}
        style={{ color: 'var(--primary)', flexShrink: 0 }}
      />
      <div className="toast-body" style={{ flex: 1 }}>
        <p style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-primary)', lineHeight: '1.4' }}>
          {message}
        </p>
        <span style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '4px', display: 'block' }}>
          {timestamp ? new Date(timestamp).toLocaleTimeString() : 'Just now'}
        </span>
      </div>
    </div>
  );
};

export default Toast;
