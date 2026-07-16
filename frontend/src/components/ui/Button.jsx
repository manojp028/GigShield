import React from 'react';

/**
 * Reusable, premium SaaS button component.
 * Props:
 * - variant: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
 * - size: 'sm' | 'md' | 'lg'
 * - loading: boolean
 * - icon: ReactNode (icon on the left)
 * - iconRight: ReactNode (icon on the right)
 */
export const Button = React.forwardRef(({
  className = '',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  icon,
  iconRight,
  children,
  style = {},
  ...props
}, ref) => {
  const getVariantClass = () => {
    switch (variant) {
      case 'primary': return 'btn-primary';
      case 'secondary': return 'btn-secondary';
      case 'outline': return 'btn-outline';
      case 'ghost': return 'btn-ghost';
      case 'danger': return 'btn-danger';
      default: return 'btn-primary';
    }
  };

  const getSizeClass = () => {
    switch (size) {
      case 'sm': return 'btn-sm';
      case 'lg': return 'btn-lg';
      default: return 'btn-md';
    }
  };

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`btn ${getVariantClass()} ${getSizeClass()} ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        fontWeight: '500',
        fontFamily: 'var(--font-body)',
        fontSize: size === 'sm' ? '13px' : '14px',
        padding: size === 'sm' ? '6px 12px' : size === 'lg' ? '12px 24px' : '10px 18px',
        borderRadius: 'var(--radius-btn)',
        height: size === 'sm' ? '34px' : size === 'lg' ? '50px' : '44px',
        cursor: (disabled || loading) ? 'not-allowed' : 'pointer',
        opacity: (disabled || loading) ? 0.6 : 1,
        transition: 'all var(--transition-fast)',
        border: variant === 'outline' ? '1px solid var(--border-color)' : variant === 'secondary' ? '1px solid var(--border-color)' : '1px solid transparent',
        backgroundColor: variant === 'primary' ? 'var(--primary)' : variant === 'secondary' ? 'var(--bg-secondary)' : variant === 'outline' ? 'transparent' : variant === 'ghost' ? 'transparent' : 'var(--color-danger)',
        color: variant === 'primary' ? '#FFFFFF' : variant === 'secondary' ? 'var(--text-primary)' : variant === 'outline' ? 'var(--text-primary)' : variant === 'ghost' ? 'var(--text-primary)' : '#FFFFFF',
        ...style
      }}
      {...props}
    >
      {loading && (
        <span
          className="animate-spin"
          style={{
            width: '14px',
            height: '14px',
            border: '2px solid currentColor',
            borderLeftColor: 'transparent',
            borderRadius: '50%',
            display: 'inline-block'
          }}
        />
      )}
      {!loading && icon}
      {children}
      {!loading && iconRight}
    </button>
  );
});

Button.displayName = 'Button';
export default Button;
