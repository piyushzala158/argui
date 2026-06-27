import type { FormEvent } from "react";
import { useComposer, type UseComposerOptions } from "@argui/react";

export type ComposerProps = UseComposerOptions & {
  readonly placeholder?: string;
};

export function Composer({
  placeholder = "Ask Argui...",
  ...options
}: ComposerProps) {
  const composer = useComposer(options);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    composer.submit();
  }

  return (
    <form data-argui-composer="true" onSubmit={submit}>
      <textarea
        aria-label="Message"
        value={composer.text}
        placeholder={placeholder}
        onChange={(event) => composer.setText(event.target.value)}
      />
      <button
        type="submit"
        disabled={composer.isRunning || composer.text.trim().length === 0}
      >
        Send
      </button>
      <button
        type="button"
        onClick={() => composer.cancel()}
        disabled={!composer.isRunning}
      >
        Cancel
      </button>
    </form>
  );
}
