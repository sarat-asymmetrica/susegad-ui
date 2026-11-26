// Proposal chrome strings: metadata labels and signature controls added around the Markdown.
// Shared by the page builder (proposal.page.js) and the live script (proposal.js).

/** UI chrome strings added around the Markdown content. */
export const STRINGS = {
  for: 'For',
  from: 'From',
  date: 'Date',
  holds: 'Valid until',
  keep: 'Print or save a signed copy',
  signed: (option, name) => `Signed${name ? ` by ${name}` : ''}${option ? ` for option ${option}` : ''}. Print or save this page to keep a copy.`,
  unsigned: 'Not signed yet.',
};
