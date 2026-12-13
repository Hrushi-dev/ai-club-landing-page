import { useEffect, useRef } from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'sakuga-dropzone': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        label?: string;
        accept?: string;
      };
    }
  }
}

interface SakugaCoverDropzoneProps {
  onFile: (file: File) => void;
  onDroppedName?: (name: string) => void;
  onClear?: () => void;
}

/**
 * Wraps the standalone `<sakuga-dropzone>` web component from `/dropzone.js`:
 * - Listens to its `change` CustomEvent (`e.detail.name`)
 * - Reads the real File object in capture phase on the shadow root before `<sakuga-dropzone>` clears its file input
 */
export function SakugaCoverDropzone({
  onFile,
  onDroppedName,
  onClear,
}: SakugaCoverDropzoneProps) {
  const hostRef = useRef<HTMLElement>(null);
  const callbacksRef = useRef({ onFile, onDroppedName, onClear });
  callbacksRef.current = { onFile, onDroppedName, onClear };

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    let cleanShadow = () => {};

    const onSakugaChange = (event: Event) => {
      const detail = (event as CustomEvent<{ name?: string }>).detail;
      if (detail?.name) callbacksRef.current.onDroppedName?.(detail.name);
    };

    const bindShadow = () => {
      cleanShadow();
      const sr = el.shadowRoot;
      if (!sr) return;

      const fileIn = sr.querySelector<HTMLInputElement>('input[type="file"]');
      const zone = sr.querySelector<HTMLElement>('.zone');
      const resetBtn = sr.querySelector<HTMLButtonElement>('.reset');

      const onInputChange = () => {
        const f = fileIn?.files?.[0];
        if (f) callbacksRef.current.onFile(f);
      };
      const onDrop = (e: DragEvent) => {
        const f = e.dataTransfer?.files?.[0];
        if (f) callbacksRef.current.onFile(f);
      };
      const onReset = () => {
        callbacksRef.current.onClear?.();
      };

      fileIn?.addEventListener('change', onInputChange, true);
      zone?.addEventListener('drop', onDrop, true);
      resetBtn?.addEventListener('click', onReset);

      cleanShadow = () => {
        fileIn?.removeEventListener('change', onInputChange, true);
        zone?.removeEventListener('drop', onDrop, true);
        resetBtn?.removeEventListener('click', onReset);
      };
    };

    el.addEventListener('change', onSakugaChange);
    bindShadow();
    if (!el.shadowRoot && 'customElements' in window) {
      void window.customElements.whenDefined('sakuga-dropzone').then(bindShadow);
    }

    return () => {
      el.removeEventListener('change', onSakugaChange);
      cleanShadow();
    };
  }, []);

  return (
    <sakuga-dropzone
      ref={hostRef}
      label="Drop pic or MP4"
      accept="image/png,image/jpeg,image/webp,video/mp4"
    />
  );
}
