import React from 'react';
import Button from './Button.jsx';

export const EmptyState = ({
  icon: Icon,
  title = 'No records found',
  description = 'There is currently no data logged in this section.',
  actionText,
  onAction,
  actionIcon,
  style = {},
  ...props
}) => {
  return (
    <div
      className="empty-panel animate-fade-in"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 24px',
        textAlign: 'center',
        color: 'var(--text-secondary)',
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-card)',
        margin: '16px 0',
        ...style
      }}
      {...props}
    >
      {Icon && (
        <Icon
          size={48}
          className="empty-icon"
          style={{
            color: 'var(--text-secondary)',
            opacity: 0.5,
            marginBottom: '16px'
          }}
        />
      )}
      <h3
        style={{
          fontSize: '18px',
          fontWeight: '600',
          color: 'var(--text-primary)',
          marginBottom: '8px',
          letterSpacing: '-0.01em'
        }}
      >
        {title}
      </h3>
      <p
        style={{
          fontSize: '14px',
          color: 'var(--text-secondary)',
          maxWidth: '360px',
          lineHeight: '1.5',
          marginBottom: actionText ? '20px' : '0'
        }}
      >
        {description}
      </p>
      {actionText && onAction && (
        <Button
          variant="outline"
          onClick={onAction}
          icon={actionIcon}
          size="sm"
        >
          {actionText}
        </Button>
      )}
    </div>
  );
};

export default EmptyState;
