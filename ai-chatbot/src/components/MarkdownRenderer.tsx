import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface MarkdownRendererProps {
  text: string;
}

export function MarkdownRenderer({ text }: MarkdownRendererProps) {
  if (!text) return null;

  // Split text into code blocks versus regular text
  const parts = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 leading-relaxed text-sm break-words antialiased text-stone-800 dark:text-stone-100">
      {parts.map((part, index) => {
        // Check if this part is a code block
        if (part.startsWith("```") && part.endsWith("```")) {
          return <CodeBlock key={index} rawContent={part} />;
        } else {
          return <TextBlock key={index} rawText={part} />;
        }
      })}
    </div>
  );
}

// Sub-component for code blocks
function CodeBlock({ rawContent }: { rawContent: string; key?: React.Key }) {
  const [copied, setCopied] = useState(false);

  // Strip backticks and separate language from actual code content
  const cleanStr = rawContent.slice(3, -3).trim();
  const firstLineIdx = cleanStr.indexOf("\n");
  let language = "code";
  let code = cleanStr;

  if (firstLineIdx !== -1) {
    const putativeLang = cleanStr.slice(0, firstLineIdx).trim();
    // Simple filter to check if it looks like a programming language
    if (putativeLang.length > 0 && putativeLang.length < 15 && !putativeLang.includes(" ")) {
      language = putativeLang;
      code = cleanStr.slice(firstLineIdx + 1);
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text into clipboard:", err);
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-lg border border-stone-200 dark:border-zinc-800 shadow-sm">
      <div className="flex items-center justify-between bg-stone-100 dark:bg-zinc-800/80 px-4 py-1.5 text-xs text-stone-500 dark:text-stone-400 font-mono border-b border-stone-200 dark:border-zinc-800 selection:bg-transparent">
        <span>{language.toUpperCase()}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 hover:text-stone-800 dark:hover:text-stone-100 transition-colors py-1 px-2 rounded hover:bg-stone-200/50 dark:hover:bg-zinc-700/50 cursor-pointer"
          aria-label="Copy code snippet"
        >
          {copied ? (
            <>
              <Check size={13} className="text-emerald-500" />
              <span className="text-emerald-500 font-medium">Copied</span>
            </>
          ) : (
            <>
              <Copy size={13} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto custom-scrollbar p-4 bg-stone-900 text-stone-100">
        <pre className="font-mono text-xs leading-5 select-text tab-size-4">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}

// Formatter for Inline elements, such as italics, bold, code segments and link tags safely
function parseInlineMarkup(inlineText: string): React.ReactNode[] {
  // Regex pattern to pick upbold (**), italic (* or _), inline code (`), and hyperlinks ([label](url))
  const tokens = inlineText.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`|\[.*?\]\(.*?\))/g);

  return tokens.map((token, index) => {
    if (token.startsWith("**") && token.endsWith("**")) {
      return <strong key={index} className="font-bold text-stone-900 dark:text-white">{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith("*") && token.endsWith("*")) {
      return <em key={index} className="italic text-stone-800 dark:text-stone-200">{token.slice(1, -1)}</em>;
    }
    if (token.startsWith("`") && token.endsWith("`")) {
      return (
        <code
          key={index}
          className="font-mono px-1.5 py-0.5 text-xs font-semibold bg-stone-100 dark:bg-zinc-800 border border-stone-200/50 dark:border-zinc-700/50 rounded text-rose-600 dark:text-rose-400"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = token.match(/^\[(.*?)\]\((.*?)\)$/);
    if (linkMatch) {
      const [, label, url] = linkMatch;
      return (
        <a
          key={index}
          href={url}
          target="_blank"
          referrerPolicy="no-referrer"
          rel="noopener noreferrer"
          className="text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 underline font-medium"
        >
          {label}
        </a>
      );
    }
    return token;
  });
}

// Sub-component for running paragraph text line formatting
function TextBlock({ rawText }: { rawText: string; key?: React.Key }) {
  // Split on row boundaries
  const lines = rawText.split("\n");
  const processedBlocks: React.ReactNode[] = [];

  let activeListItems: React.ReactNode[] = [];

  const flushList = (key: number) => {
    if (activeListItems.length > 0) {
      processedBlocks.push(
        <ul key={`ul-${key}`} className="list-disc pl-5 my-2 space-y-1 text-stone-700 dark:text-stone-200">
          {activeListItems}
        </ul>
      );
      activeListItems = [];
    }
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();

    // Headers formatting
    if (trimmed.startsWith("### ")) {
      flushList(index);
      processedBlocks.push(
        <h4 key={index} className="text-sm font-semibold text-stone-900 dark:text-white pt-2 pb-1 font-display">
          {parseInlineMarkup(trimmed.slice(4))}
        </h4>
      );
      return;
    }
    if (trimmed.startsWith("## ")) {
      flushList(index);
      processedBlocks.push(
        <h3 key={index} className="text-base font-bold text-stone-900 dark:text-white pt-3 pb-1 font-display">
          {parseInlineMarkup(trimmed.slice(3))}
        </h3>
      );
      return;
    }
    if (trimmed.startsWith("# ")) {
      flushList(index);
      processedBlocks.push(
        <h2 key={index} className="text-lg font-bold text-stone-900 dark:text-white pt-4 pb-1.5 font-display border-b border-stone-100 dark:border-zinc-800">
          {parseInlineMarkup(trimmed.slice(2))}
        </h2>
      );
      return;
    }

    // List item detections
    const isBulletList = trimmed.startsWith("* ") || trimmed.startsWith("- ") || trimmed.startsWith("• ");
    if (isBulletList) {
      const cleanLine = trimmed.replace(/^(\*\s|-\s|•\s)/, "");
      activeListItems.push(
        <li key={`li-${index}`} className="leading-relaxed">
          {parseInlineMarkup(cleanLine)}
        </li>
      );
      return;
    }

    // Blockquote detection
    if (trimmed.startsWith("> ")) {
      flushList(index);
      processedBlocks.push(
        <blockquote key={index} className="border-l-4 border-indigo-500/50 bg-indigo-50/20 dark:bg-indigo-950/10 px-4 py-2 my-2 text-stone-600 dark:text-stone-300 rounded-r italic">
          {parseInlineMarkup(trimmed.slice(2))}
        </blockquote>
      );
      return;
    }

    // Blank row spacer lines
    if (trimmed === "") {
      flushList(index);
      return;
    }

    // standard line - compile to simple paragraph
    flushList(index);
    processedBlocks.push(
      <p key={index} className="my-1.5 leading-relaxed text-stone-700 dark:text-stone-200">
        {parseInlineMarkup(line)}
      </p>
    );
  });

  // Flush remaining lists if any exists
  flushList(lines.length);

  return <div className="space-y-1">{processedBlocks}</div>;
}
