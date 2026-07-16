import React from 'react';

export const Loader = ({
  message = 'Retrieving data securely...',
  style = {},
  ...props
}) => {
  return (
    <div
      className="app-loader animate-fade-in"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px',
        color: 'var(--text-secondary)',
        gap: '16px',
        ...style
      }}
      {...props}
    >
      <div
        className="spinner"
        style={{
          width: '36px',
          height: '36px',
          border: '3px solid rgba(37, 99, 235, 0.1)',
          borderLeftColor: 'var(--primary)',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite'
        }}
      />
      {message && (
        <p
          style={{
            fontSize: '14px',
            fontWeight: '500',
            fontFamily: 'var(--font-body)',
            letterSpacing: '0.01em'
          }}
        >
          {message}
        </p>
      )}
    </div>
  );
};

export default Loader;
