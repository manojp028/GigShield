import React from 'react';

/**
 * Reusable, premium SaaS input field.
 * Props:
 * - label: string (optional input label)
 * - error: string (optional validation error message)
 * - type: 'text' | 'email' | 'password' | 'number' | 'date' | 'file' | 'select' | 'textarea'
 * - icon: ReactNode (optional left icon decoration)
 * - children: ReactNode (for select options)
 */
export const Input = React.forwardRef(({
  className = '',
  label,
  error,
  type = 'text',
  icon,
  children,
  style = {},
  ...props
}, ref) => {
  const renderInput = () => {
    const inputStyle = {
      width: '100%',
      height: type === 'textarea' ? 'auto' : '46px',
      backgroundColor: 'var(--bg-secondary)',
      border: error ? '1px solid var(--color-danger)' : '1px solid #CBD5E1',
      borderRadius: 'var(--radius-input)',
      padding: icon ? '10px 14px 10px 40px' : '10px 14px',
      color: 'var(--text-primary)',
      fontFamily: 'var(--font-body)',
      fontSize: '14px',
      outline: 'none',
      transition: 'all var(--transition-fast)',
      boxShadow: 'none',
      ...style
    };

    const handleFocus = (e) => {
      e.target.style.borderColor = 'var(--primary)';
      e.target.style.boxShadow = '0 0 0 1px var(--primary), 0 0 12px rgba(37, 99, 235, 0.15)';
    };

    const handleBlur = (e) => {
      e.target.style.borderColor = error ? 'var(--color-danger)' : '#CBD5E1';
      e.target.style.boxShadow = 'none';
    };

    if (type === 'select') {
      return (
        <select
          ref={ref}
          style={inputStyle}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...props}
        >
          {children}
        </select>
      );
    }

    if (type === 'textarea') {
      return (
        <textarea
          ref={ref}
          style={{ ...inputStyle, minHeight: '100px', resize: 'vertical' }}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...props}
        />
      );
    }

    return (
      <input
        ref={ref}
        type={type}
        style={inputStyle}
        onFocus={handleFocus}
        onBlur={handleBlur}
        {...props}
      />
    );
  };

  return (
    <div className={`form-group ${className}`} style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      {label && (
        <label
          style={{
            display: 'block',
            fontSize: '13px',
            fontWeight: '600',
            color: 'var(--text-secondary)',
            marginBottom: '2px',
            fontFamily: 'var(--font-body)'
          }}
        >
          {label}
        </label>
      )}
      <div style={{ position: 'relative', width: '100%' }}>
        {icon && (
          <div
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none'
            }}
          >
            {icon}
          </div>
        )}
        {renderInput()}
      </div>
      {error && (
        <span style={{ fontSize: '12px', color: 'var(--color-danger)', fontWeight: '500', marginTop: '2px' }}>
          {error}
        </span>
      )}
    </div>
  );
});

Input.displayName = 'Input';
export default Input;
