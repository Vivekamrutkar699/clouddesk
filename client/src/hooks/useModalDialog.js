import { useEffect, useState } from 'react';

// Opens a native <dialog> as a modal while the component is mounted. The browser would hand
// focus back to the opening button on close, but React has already removed the dialog by
// then, so focus is returned here instead. Keyboard users keep their place.
export function useModalDialog(ref) {
  // Read while rendering: later, the dialog's own autofocus may have moved focus.
  const [opener] = useState(() => document.activeElement);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, [ref, opener]);
}
