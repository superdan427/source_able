import React from 'react';
import { Supplier } from './types';

export const FlaggedGap: React.FC<{ text: string }> = ({ text }) => (
  <div style={{
    display: 'inline-block',
    border: '2px solid var(--vermillion)',
    color: 'var(--vermillion)',
    padding: '2px 8px',
    fontWeight: 'bold',
    textTransform: 'uppercase',
    transform: 'rotate(-5deg)',
    fontSize: '0.7rem',
    marginTop: '8px',
    fontFamily: 'IBM Plex Sans'
  }}>
    {text}
  </div>
);

export const ResultsPanel: React.FC<{ suppliers: Supplier[] }> = ({ suppliers }) => {
  if (!suppliers || suppliers.length === 0) return null;
  return (
    <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {suppliers.map(s => <SupplierRow key={s.id} supplier={s} />)}
    </div>
  );
};

export const SupplierMessage: React.FC<{ zh: string; en: string }> = ({ zh, en }) => (
  <div style={{
    marginTop: '16px',
    borderLeft: '3px solid #B8924A',
    paddingLeft: '12px',
    paddingTop: '8px',
    paddingBottom: '8px',
    backgroundColor: 'rgba(184, 146, 74, 0.06)',
  }}>
    <div style={{
      fontSize: '0.65rem',
      fontFamily: 'IBM Plex Sans',
      fontWeight: 700,
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
      color: '#B8924A',
      marginBottom: '8px',
    }}>
      Message to supplier
    </div>
    <p style={{
      margin: '0 0 6px 0',
      fontSize: '0.88rem',
      lineHeight: '1.55',
      fontFamily: 'IBM Plex Sans',
      color: '#1B2A35',
    }}>
      {zh}
    </p>
    <p style={{
      margin: 0,
      fontSize: '0.8rem',
      lineHeight: '1.5',
      fontFamily: 'IBM Plex Sans',
      color: '#1B2A35',
      opacity: 0.6,
      fontStyle: 'italic',
    }}>
      {en}
    </p>
  </div>
);

export const SupplierRow: React.FC<{ supplier: Supplier }> = ({ supplier }) => (
  <div style={{
    background: '#FFF',
    border: '1px solid #D1C7B7',
    padding: '24px 20px 20px 20px',
    position: 'relative',
    minHeight: '120px',
    boxShadow: 'none' // Explicitly prohibiting standard drop shadows
  }}>
    {/* Swing Ticket Graphic */}
    <div style={{
      position: 'absolute',
      top: '10px',
      right: '10px',
      width: '12px',
      height: '12px',
      borderRadius: '50%',
      background: 'var(--muslin)',
      border: '1px solid #D1C7B7'
    }} />
    <div style={{
      position: 'absolute',
      top: '0px',
      right: '15px',
      width: '1px',
      height: '10px',
      background: '#D1C7B7'
    }} />

    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
      {supplier.photoPath && (
        <img
          src={supplier.photoPath}
          alt={`${supplier.name} fabric swatch`}
          style={{
            width: '54px',
            height: '54px',
            objectFit: 'cover',
            border: '1px solid #D1C7B7',
            borderRadius: 0,
            boxShadow: 'none',
            flexShrink: 0,
            display: 'block'
          }}
        />
      )}
      <h3 style={{ fontSize: '1.2rem', margin: 0 }}>{supplier.name}</h3>
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
      <div>
        <label style={{ fontSize: '0.7rem', display: 'block', opacity: 0.7 }}>UNIT PRICE</label>
        <span className="mono-value">{supplier.unitPrice}</span>
      </div>
      <div>
        <label style={{ fontSize: '0.7rem', display: 'block', opacity: 0.7 }}>GSM</label>
        <span className="mono-value">{supplier.gsm}</span>
      </div>
      <div>
        <label style={{ fontSize: '0.7rem', display: 'block', opacity: 0.7 }}>MOQ</label>
        <span className="mono-value">{supplier.moq}</span>
      </div>
      <div>
        <label style={{ fontSize: '0.7rem', display: 'block', opacity: 0.7 }}>LEAD TIME</label>
        <span className="mono-value">{supplier.leadTime}</span>
      </div>
    </div>

    {supplier.flaggedGap && <FlaggedGap text={supplier.flaggedGap} />}
    {supplier.supplierMessage && (
      <SupplierMessage zh={supplier.supplierMessage.zh} en={supplier.supplierMessage.en} />
    )}
  </div>
);