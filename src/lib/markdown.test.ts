import { describe, expect, it } from 'vitest';
import { parseBlocks, parseFrontmatter, parseInline, stripMarkdown } from './markdown';

describe('parseFrontmatter', () => {
  it('reads key: value pairs and the body', () => {
    const { data, body } = parseFrontmatter('---\nera: ancient\ntopic: meso\n---\n\nHello world\n');
    expect(data).toEqual({ era: 'ancient', topic: 'meso' });
    expect(body).toBe('Hello world');
  });

  it('returns the whole text when there is no frontmatter', () => {
    const { data, body } = parseFrontmatter('# Just a note');
    expect(data).toEqual({});
    expect(body).toBe('# Just a note');
  });

  it('ignores blank lines and comments', () => {
    const { data } = parseFrontmatter('---\n# comment\n\nera: x\n---\nbody');
    expect(data).toEqual({ era: 'x' });
  });

  it('handles CRLF files', () => {
    const { data, body } = parseFrontmatter('---\r\nera: x\r\n---\r\nbody\r\n');
    expect(data.era).toBe('x');
    expect(body).toBe('body');
  });
});

describe('parseBlocks', () => {
  it('parses headings, paragraphs, lists, quotes and rules', () => {
    const blocks = parseBlocks(
      ['# Title', '', 'A paragraph.', '', '- one', '- two', '', '1. first', '2. second', '', '> quoted', '', '---'].join('\n'),
    );
    expect(blocks).toEqual([
      { type: 'heading', level: 1, text: 'Title' },
      { type: 'paragraph', text: 'A paragraph.' },
      { type: 'list', ordered: false, items: ['one', 'two'] },
      { type: 'list', ordered: true, items: ['first', 'second'] },
      { type: 'quote', text: 'quoted' },
      { type: 'rule' },
    ]);
  });

  it('joins wrapped paragraph lines', () => {
    expect(parseBlocks('one\ntwo')).toEqual([{ type: 'paragraph', text: 'one two' }]);
  });
});

describe('parseInline', () => {
  it('splits bold, italic, code and links', () => {
    const tokens = parseInline('A **bold** and *soft* `code` [link](https://example.org).');
    expect(tokens).toEqual([
      { type: 'text', text: 'A ' },
      { type: 'strong', text: 'bold' },
      { type: 'text', text: ' and ' },
      { type: 'em', text: 'soft' },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'code' },
      { type: 'text', text: ' ' },
      { type: 'link', text: 'link', href: 'https://example.org' },
      { type: 'text', text: '.' },
    ]);
  });

  it('refuses javascript: links', () => {
    const tokens = parseInline('[click](javascript:alert(1))');
    expect(tokens.every((token) => token.type !== 'link')).toBe(true);
    expect(tokens[0]).toEqual({ type: 'text', text: 'click' });
  });

  it('leaves unmatched markers as text', () => {
    expect(parseInline('2 * 3 = 6')).toEqual([{ type: 'text', text: '2 * 3 = 6' }]);
  });
});

describe('stripMarkdown', () => {
  it('flattens formatting for search', () => {
    expect(stripMarkdown('# Title\n\nSome **bold** [link](https://x.test) text.')).toBe(
      'Title Some bold link text.',
    );
  });
});
