export const BEFORE_NAVIGATE_EVENT = 'nodus:before-navigate'

/**
 * Navigation programmatique qui respecte `UnsavedChangesGuard` : si un formulaire
 * modifié est affiché, il annule l'événement et demande confirmation avant de partir.
 */
export function requestNavigation(to: string, navigate: (to: string) => void): void {
  const event = new CustomEvent(BEFORE_NAVIGATE_EVENT, {
    cancelable: true,
    detail: { destination: to },
  })
  // dispatchEvent renvoie false si un garde a annulé l'événement.
  if (window.dispatchEvent(event)) navigate(to)
}