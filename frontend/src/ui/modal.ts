/** A fixed heading and close button around independently scrollable content. */
export function modalContent({
  titleId,
  title,
  closeLabel,
  content,
  footer = "",
  scrollClass = "",
}: {
  titleId: string;
  title: string;
  closeLabel: string;
  content: string;
  footer?: string;
  scrollClass?: string;
}) {
  return `<div class="modal-header"><h1 id="${titleId}">${title}</h1><button class="dialog-close" aria-label="${closeLabel}">×</button></div><div class="modal-scroll ${scrollClass}">${content}</div>${footer}`;
}
