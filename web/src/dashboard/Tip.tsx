/** A hover tooltip (daisyUI) that marks its child as explainable with a dotted underline. */
export function Tip({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <span
      className="tooltip tooltip-top cursor-help decoration-dotted underline-offset-2 [text-decoration-line:underline]"
      data-tip={text}
    >
      {children}
    </span>
  );
}
