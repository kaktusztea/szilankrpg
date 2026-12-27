import type { ComponentProps, ReactNode } from 'react';
import { PopupOverlay } from '../PopupOverlay';
import { FokRadios } from './PickerComponents';

type Props = ComponentProps<typeof FokRadios> & {
  label: ReactNode;
  /** The label is longer than the buttons: centred. */
  középre?: boolean;
  onClose: () => void;
};

/** Popup with one row of grade buttons: choosing one is the caller's job to close. */
export function FokPickerPopup({ label, középre = false, onClose, ...radios }: Props) {
  return (
    <PopupOverlay onClose={onClose}>
      <label className={középre ? 'fort-label-centered' : undefined}>{label}</label>
      <FokRadios {...radios} />
    </PopupOverlay>
  );
}
