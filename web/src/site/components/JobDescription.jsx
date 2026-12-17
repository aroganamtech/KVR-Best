// Renders a job description written as plain text with a tiny set of conventions
// (so admins can post structured roles without HTML):
//   "## Heading"   section heading      "### Heading"  sub-heading
//   "- item"       bullet               "1. item"      numbered item
//   anything else  paragraph
export function parseJob(text = '') {
  const blocks = [];
  let list = null;
  const flush = () => { if (list) { blocks.push(list); list = null; } };
  text.split(/\r?\n/).forEach((raw) => {
    const line = raw.trim();
    if (!line) return flush();
    let m;
    if ((m = line.match(/^###\s+(.*)/))) { flush(); blocks.push({ t: 'h4', text: m[1] }); }
    else if ((m = line.match(/^##\s+(.*)/))) { flush(); blocks.push({ t: 'h3', text: m[1] }); }
    else if ((m = line.match(/^[-*•]\s+(.*)/))) { if (!list || list.t !== 'ul') { flush(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); }
    else if ((m = line.match(/^\d+[.)]\s+(.*)/))) { if (!list || list.t !== 'ol') { flush(); list = { t: 'ol', items: [] }; } list.items.push(m[1]); }
    else { flush(); blocks.push({ t: 'p', text: line }); }
  });
  flush();
  return blocks;
}

// First plain paragraph(s) before any heading – used as the card summary.
export function jobSummary(text = '') {
  const blocks = parseJob(text);
  const out = [];
  for (const b of blocks) { if (b.t !== 'p') break; out.push(b.text); }
  return out.join(' ') || (blocks.find((b) => b.t === 'p') || {}).text || '';
}

export default function JobDescription({ text }) {
  return (
    <div className="jd">
      {parseJob(text).map((b, i) => {
        if (b.t === 'h3') return <h3 key={i}>{b.text}</h3>;
        if (b.t === 'h4') return <h4 key={i}>{b.text}</h4>;
        if (b.t === 'ul') return <ul key={i}>{b.items.map((x, j) => <li key={j}>{x}</li>)}</ul>;
        if (b.t === 'ol') return <ol key={i}>{b.items.map((x, j) => <li key={j}>{x}</li>)}</ol>;
        return <p key={i}>{b.text}</p>;
      })}
    </div>
  );
}
