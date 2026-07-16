import React from 'react';

export const Table = ({ children, className = '', style = {}, ...props }) => (
  <div
    className="table-container"
    style={{
      width: '100%',
      overflowX: 'auto',
      borderRadius: '12px',
      border: '1px solid var(--border-color)',
      backgroundColor: 'var(--bg-secondary)',
      ...style
    }}
  >
    <table
      className={`table ${className}`}
      style={{
        width: '100%',
        borderCollapse: 'collapse',
        textAlign: 'left',
        fontSize: '14px',
        fontFamily: 'var(--font-body)'
      }}
      {...props}
    >
      {children}
    </table>
  </div>
);

export const TableHeader = ({ children, style = {}, ...props }) => (
  <thead
    style={{
      backgroundColor: 'var(--bg-color)',
      borderBottom: '1px solid var(--border-color)',
      position: 'sticky',
      top: 0,
      zIndex: 10,
      ...style
    }}
    {...props}
  >
    {children}
  </thead>
);

export const TableBody = ({ children, style = {}, ...props }) => (
  <tbody
    style={{
      ...style
    }}
    {...props}
  >
    {children}
  </tbody>
);

export const TableRow = ({ children, onClick, style = {}, className = '', ...props }) => (
  <tr
    onClick={onClick}
    className={`tr ${className}`}
    style={{
      borderBottom: '1px solid var(--border-color)',
      cursor: onClick ? 'pointer' : 'default',
      transition: 'background-color var(--transition-fast)',
      backgroundColor: 'transparent',
      ...style
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.backgroundColor = 'rgba(15, 23, 42, 0.02)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.backgroundColor = 'transparent';
    }}
    {...props}
  >
    {children}
  </tr>
);

export const TableCell = ({ children, style = {}, ...props }) => (
  <td
    style={{
      padding: '14px 20px',
      color: 'var(--text-primary)',
      verticalAlign: 'middle',
      ...style
    }}
    {...props}
  >
    {children}
  </td>
);

export const TableHeaderCell = ({ children, style = {}, ...props }) => (
  <th
    style={{
      padding: '14px 20px',
      color: 'var(--text-secondary)',
      fontWeight: '600',
      fontSize: '12px',
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      verticalAlign: 'middle',
      ...style
    }}
    {...props}
  >
    {children}
  </th>
);
