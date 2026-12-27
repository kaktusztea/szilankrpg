import type { ReactNode } from 'react';

interface Props {
  /** The spinner replaces the label and the button is disabled. */
  tölt: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}

/** Button that shows a spinner while a native file dialog is being prepared. */
export function ToltoGomb({ tölt, onClick, className = 'menu-item', children }: Props) {
  return (
    <button className={className} disabled={tölt} onClick={onClick}>
      {tölt ? <span className="slot-btn-spinner" /> : children}
    </button>
  );
}
