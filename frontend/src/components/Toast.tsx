import { useRef } from "react";
import { CheckIcon } from "./Icons";

export default function Toast({ message }: { message: string | null }) {
  // keep the last text while the toast fades out
  const last = useRef<string | null>(null);
  if (message) last.current = message;
  return (
    <div className={`toast${message ? " show" : ""}`} role="status" aria-live="polite" aria-hidden={!message}>
      {last.current && <><span className="toast-check"><CheckIcon /></span>{last.current}</>}
    </div>
  );
}
