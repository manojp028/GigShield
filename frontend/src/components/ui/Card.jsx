import React from 'react';

export const Card = React.forwardRef(({ className = '', style = {}, hoverLift = false, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={`glass-panel ${hoverLift ? 'card-lift' : ''} ${className}`}
      style={{
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-card)',
        boxShadow: 'var(--shadow-card)',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        transition: 'all var(--transition-normal)',
        ...style
      }}
      {...props}
    />
  );
});
Card.displayName = 'Card';

export const CardHeader = ({ className = '', style = {}, ...props }) => (
  <div
    className={`card-header ${className}`}
    style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '4px',
      borderBottom: '1px solid var(--border-color)',
      paddingBottom: '16px',
      margin: '-24px -24px 0 -24px',
      padding: '20px 24px',
      ...style
    }}
    {...props}
  />
);
CardHeader.displayName = 'CardHeader';

export const CardTitle = ({ className = '', style = {}, level = 3, ...props }) => {
  const Tag = `h${level}`;
  return (
    <Tag
      className={`card-title ${className}`}
      style={{
        fontSize: '18px',
        fontWeight: '600',
        color: 'var(--text-primary)',
        letterSpacing: '-0.02em',
        ...style
      }}
      {...props}
    />
  );
};
CardTitle.displayName = 'CardTitle';

export const CardDescription = ({ className = '', style = {}, ...props }) => (
  <p
    className={`card-desc ${className}`}
    style={{
      fontSize: '13px',
      color: 'var(--text-secondary)',
      lineHeight: '1.4',
      ...style
    }}
    {...props}
  />
);
CardDescription.displayName = 'CardDescription';

export const CardContent = ({ className = '', style = {}, ...props }) => (
  <div
    className={`card-content ${className}`}
    style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
      ...style
    }}
    {...props}
  />
);
CardContent.displayName = 'CardContent';

export const CardFooter = ({ className = '', style = {}, ...props }) => (
  <div
    className={`card-footer ${className}`}
    style={{
      borderTop: '1px solid var(--border-color)',
      paddingTop: '16px',
      marginTop: '16px',
      display: 'flex',
      justifyContent: 'flex-end',
      gap: '12px',
      ...style
    }}
    {...props}
  />
);
CardFooter.displayName = 'CardFooter';
