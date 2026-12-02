import React from 'react';

export function Section({ title, aside, children, id }) {
  return <section id={id} className="section"><header className="section-title"><h2>{title}</h2>{aside}</header>{children}</section>;
}
export function Meter({ value, striped, label }) {
  const width = Math.max(0, Math.min(100, value * 100));
  return <div className="meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100}
    aria-valuenow={Math.round(width)}><span className={striped ? 'striped' : ''} style={{ width: width + '%' }} /></div>;
}
