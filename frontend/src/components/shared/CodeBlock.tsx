import { useState } from "react";

interface CodeBlockProps {
  code: string;
  label?: string;
}

export function CodeBlock({ code, label }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may not be available
    }
  }

  return (
    <div className="mt-4">
      {label ? (
        <p className="mb-2 text-xs text-slate-500">{label}</p>
      ) : null}
      <div className="relative">
        <pre className="max-h-56 overflow-auto rounded-md bg-slate-950 p-4 text-xs leading-5 text-slate-100">
          <code>{code}</code>
        </pre>
        <button
          className="absolute right-2 top-2 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-300 hover:bg-slate-700"
          onClick={handleCopy}
          type="button"
        >
          {copied ? "已复制" : "复制"}
        </button>
      </div>
    </div>
  );
}
