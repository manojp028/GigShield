import React from 'react';

/**
 * Reusable, premium SaaS skeleton placeholder.
 * Props:
 * - variant: 'text' | 'title' | 'circle' | 'rect'
 * - width: string | number
 * - height: string | number
 */
export const Skeleton = ({
  variant = 'text',
  width,
  height,
  style = {},
  ...props
}) => {
  const getStyle = () => {
    const base = {
      backgroundColor: 'var(--border-color)',
      opacity: 0.6,
      borderRadius: '4px',
      display: 'inline-block',
      ...style
    };

    if (width) base.width = typeof width === 'number' ? `${width}px` : width;
    if (height) base.height = typeof height === 'number' ? `${height}px` : height;

    switch (variant) {
      case 'circle':
        return {
          ...base,
          borderRadius: '50%',
          width: base.width || '40px',
          height: base.height || '40px'
        };
      case 'title':
        return {
          ...base,
          width: base.width || '60%',
          height: base.height || '24px',
          marginBottom: '8px'
        };
      case 'rect':
        return {
          ...base,
          borderRadius: '12px',
          width: base.width || '100%',
          height: base.height || '150px'
        };
      case 'text':
      default:
        return {
          ...base,
          width: base.width || '100%',
          height: base.height || '16px',
          marginVertical: '4px'
        };
    }
  };

  return (
    <div
      className="animate-pulse"
      style={getStyle()}
      {...props}
    />
  );
};

export const SkeletonDashboard = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', width: '100%' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div>
        <Skeleton variant="title" width={200} />
        <Skeleton variant="text" width={300} />
      </div>
      <Skeleton variant="rect" width={140} height={40} style={{ borderRadius: '20px' }} />
    </div>
    <div className="grid-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Skeleton variant="circle" width={30} height={30} />
          <Skeleton variant="text" width="50%" />
          <Skeleton variant="title" width="80%" height={32} />
        </div>
      ))}
    </div>
    <div className="grid-2">
      {[1, 2].map((i) => (
        <div key={i} className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <Skeleton variant="title" width={180} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <Skeleton variant="text" />
            <Skeleton variant="text" width="90%" />
            <Skeleton variant="text" width="80%" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default Skeleton;
