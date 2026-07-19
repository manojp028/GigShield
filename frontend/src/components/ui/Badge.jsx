import React from 'react';

/**
 * Reusable, premium SaaS status badge.
 * Props:
 * - status: 'draft' | 'proposed' | 'active' | 'submitted' | 'approved' | 'rejected' | 'completed' | 'disputed' | 'resolved' | 'voting'
 * - children: string (optional override)
 */
export const Badge = ({ status = 'draft', children, style = {}, ...props }) => {
  const getBadgeColors = () => {
    const s = status.toLowerCase();
    switch (s) {
      case 'draft':
        return {
          bg: 'rgba(100, 116, 139, 0.08)',
          text: 'var(--text-secondary)',
          border: '1px solid rgba(100, 116, 139, 0.15)'
        };
      case 'proposed':
        return {
          bg: 'rgba(14, 165, 233, 0.08)',
          text: 'var(--color-info)',
          border: '1px solid rgba(14, 165, 233, 0.15)'
        };
      case 'accepted':
        return {
          bg: 'rgba(99, 102, 241, 0.08)',
          text: '#818cf8',
          border: '1px solid rgba(99, 102, 241, 0.15)'
        };
      case 'funded':
      case 'active':
        return {
          bg: 'rgba(37, 99, 235, 0.08)',
          text: 'var(--primary)',
          border: '1px solid rgba(37, 99, 235, 0.15)'
        };
      case 'pending':
        return {
          bg: 'rgba(100, 116, 139, 0.08)',
          text: 'var(--text-secondary)',
          border: '1px solid rgba(100, 116, 139, 0.15)'
        };
      case 'uploaded':
      case 'submitted':
        return {
          bg: 'rgba(245, 158, 11, 0.08)',
          text: 'var(--color-warning)',
          border: '1px solid rgba(245, 158, 11, 0.15)'
        };
      case 'approved':
      case 'completed':
        return {
          bg: 'rgba(22, 163, 74, 0.08)',
          text: 'var(--color-success)',
          border: '1px solid rgba(22, 163, 74, 0.15)'
        };
      case 'rejected':
      case 'disputed':
        return {
          bg: 'rgba(220, 38, 38, 0.08)',
          text: 'var(--color-danger)',
          border: '1px solid rgba(220, 38, 38, 0.15)'
        };
      case 'resolved':
        return {
          bg: 'rgba(16, 185, 129, 0.1)',
          text: 'var(--color-success)',
          border: '1px solid rgba(16, 185, 129, 0.2)'
        };
      case 'voting':
        return {
          bg: 'rgba(245, 158, 11, 0.15)',
          text: 'var(--color-warning)',
          border: '1px solid rgba(245, 158, 11, 0.3)'
        };
      default:
        return {
          bg: 'rgba(100, 116, 139, 0.08)',
          text: 'var(--text-secondary)',
          border: '1px solid rgba(100, 116, 139, 0.15)'
        };
    }
  };

  const colors = getBadgeColors();

  return (
    <span
      className={`badge badge-${status}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '4px 10px',
        borderRadius: '9999px',
        fontSize: '11px',
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
        backgroundColor: colors.bg,
        color: colors.text,
        border: colors.border,
        lineHeight: 1,
        ...style
      }}
      {...props}
    >
      {children || status}
    </span>
  );
};

export default Badge;
