export function treeShortcut(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.defaultPrevented || document.querySelector('dialog[open]')) return
  const target = e.target as HTMLElement
  if (target.closest?.('input,textarea,select,[contenteditable]')) return
  if (e.altKey)
    return e.key === 'ArrowLeft' ? 'back' : e.key === 'ArrowRight' ? 'forward' : undefined
  if (e.key === ' ' && target.closest?.('button,summary')) return
  return e.key.toLowerCase()
}
