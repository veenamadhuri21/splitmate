import { useEffect, useId, useRef } from 'react';

function ErrorModal({ message }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={messageId}
      className="m-auto max-h-[85vh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-xl border-0 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/50"
    >
      <h2 id={titleId} className="text-xl font-bold text-red-700">Something went wrong</h2>
      <p id={messageId} role="alert" className="mt-3 whitespace-pre-wrap break-words text-slate-700">{message}</p>
      <div className="mt-6 flex justify-end">
        <button
          type="button"
          autoFocus
          onClick={() => dialogRef.current.close()}
          className="rounded-md bg-emerald-700 px-4 py-2 font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          Dismiss
        </button>
      </div>
    </dialog>
  );
}

function ErrorDialog({ message }) {
  return message ? <ErrorModal key={message} message={message} /> : null;
}

export default ErrorDialog;
