import { Fragment, type ReactNode } from 'react';
import { parseBlocks, parseInline } from '../lib/markdown';

function Inline({ text }: { text: string }) {
  const tokens = parseInline(text);
  return (
    <>
      {tokens.map((token, index) => {
        switch (token.type) {
          case 'strong':
            return (
              <strong key={index} className="font-semibold text-parchment-100">
                {token.text}
              </strong>
            );
          case 'em':
            return <em key={index}>{token.text}</em>;
          case 'code':
            return (
              <code
                key={index}
                className="rounded bg-ink-800 px-1 py-0.5 font-mono text-[0.85em] text-brass-300"
              >
                {token.text}
              </code>
            );
          case 'link':
            return (
              <a
                key={index}
                href={token.href}
                target="_blank"
                rel="noopener noreferrer"
                className="link"
              >
                {token.text}
              </a>
            );
          default:
            return <Fragment key={index}>{token.text}</Fragment>;
        }
      })}
    </>
  );
}

/** Renders the supported Markdown subset. No HTML is ever injected. */
export function MarkdownView({ markdown }: { markdown: string }) {
  const blocks = parseBlocks(markdown);
  const nodes: ReactNode[] = [];

  blocks.forEach((block, index) => {
    switch (block.type) {
      case 'heading': {
        const className =
          block.level <= 2
            ? 'mt-6 text-xl text-parchment-100'
            : 'mt-5 text-base font-semibold text-parchment-100';
        nodes.push(
          <p key={index} className={className}>
            <Inline text={block.text} />
          </p>,
        );
        break;
      }
      case 'list':
        nodes.push(
          block.ordered ? (
            <ol key={index} className="ml-5 list-decimal space-y-1.5 marker:text-brass-500">
              {block.items.map((item, i) => (
                <li key={i}>
                  <Inline text={item} />
                </li>
              ))}
            </ol>
          ) : (
            <ul key={index} className="ml-5 list-disc space-y-1.5 marker:text-brass-500">
              {block.items.map((item, i) => (
                <li key={i}>
                  <Inline text={item} />
                </li>
              ))}
            </ul>
          ),
        );
        break;
      case 'quote':
        nodes.push(
          <blockquote
            key={index}
            className="border-l-2 border-brass-500/50 pl-4 text-parchment-200 italic"
          >
            <Inline text={block.text} />
          </blockquote>,
        );
        break;
      case 'rule':
        nodes.push(<hr key={index} className="border-ink-700" />);
        break;
      case 'paragraph':
      default:
        nodes.push(
          <p key={index}>
            <Inline text={block.text} />
          </p>,
        );
    }
  });

  return <div className="space-y-3 text-sm leading-relaxed text-parchment-200">{nodes}</div>;
}
