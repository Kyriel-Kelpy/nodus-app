import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { Loader2, PenLine, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CardContent } from '../../types/models'
import { EDITOR_EXTENSIONS } from './editorExtensions'
import { EditorToolbar } from './EditorToolbar'
import { ImageOptionsBar } from './ImageOptionsBar'
import { useImageInsertion } from './useImageInsertion'

/** Empreinte du contenu, pour détecter une vraie modification. */
function fingerprint(editor: Editor): string {
  return editor.isEmpty ? 'null' : JSON.stringify(editor.getJSON())
}

interface RichTextEditorProps {
  /** Contenu de départ, lu une seule fois : pour le réinitialiser, remonter le composant (prop `key`). */
  initialContent: CardContent
  /** Reçoit le document JSON TipTap, ou null si l'éditeur est vide. */
  onChange: (content: CardContent) => void
  label?: string
  panelTitle?: string
  placeholder?: string
  disabled?: boolean
  autoFocus?: boolean
  /** Signale un import d'image en cours : le formulaire ne doit pas enregistrer avant la fin. */
  onImageBusyChange?: (busy: boolean) => void
  /** Couverture actuelle de la carte (pour l'indiquer dans les réglages d'image). */
  coverImageId?: string | null
  /** Si fourni, une image du contenu peut être choisie comme couverture. */
  onUseAsCover?: (imageId: string) => void
}

export function RichTextEditor({
  initialContent,
  onChange,
  label = 'Contenu de la carte',
  panelTitle = 'Rédaction',
  placeholder = 'Écrivez ici…',
  disabled = false,
  autoFocus = false,
  onImageBusyChange,
  coverImageId = null,
  onUseAsCover,
}: RichTextEditorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const dialogTitleId = useId()
  const wasOpenRef = useRef(false)

  const closePanel = useCallback(() => {
    setIsOpen(false)
  }, [])

  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  // L'éditeur n'existe qu'après le premier rendu : les gestionnaires de collage et de dépôt,
  // définis à sa création, le retrouvent par cette référence.
  const editorRef = useRef<Editor | null>(null)
  const getEditor = useCallback(() => editorRef.current, [])
  const images = useImageInsertion(getEditor)
  const insertFilesRef = useRef(images.insertFiles)
  useEffect(() => {
    insertFilesRef.current = images.insertFiles
  })

  const onImageBusyChangeRef = useRef(onImageBusyChange)
  useEffect(() => {
    onImageBusyChangeRef.current = onImageBusyChange
  })
  const imagesBusy = images.isBusy
  useEffect(() => {
    onImageBusyChangeRef.current?.(imagesBusy)
  }, [imagesBusy])

  // TipTap émet un « update » à l'initialisation : on ne signale que les vrais changements.
  const lastEmittedRef = useRef<string | null>(null)

  const editor = useEditor({
    extensions: EDITOR_EXTENSIONS,
    content: initialContent,
    editable: !disabled,
    autofocus: autoFocus ? 'end' : false,
    editorProps: {
      attributes: {
        class: 'nodus-prose min-h-56 px-4 py-3 outline-none',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
      },
      // Image collée (capture d'écran, « copier l'image ») : seulement si le presse-papiers ne
      // contient pas de texte, pour ne pas remplacer un collage de texte (tableur, page web…).
      handlePaste: (_view, event) => {
        const data = event.clipboardData
        if (!data) return false
        const files = Array.from(data.files).filter((file) => file.type.startsWith('image/'))
        if (files.length === 0 || data.getData('text/plain').trim() !== '') return false
        event.preventDefault()
        void insertFilesRef.current(files)
        return true
      },
      // Fichier déposé depuis l'extérieur. Le déplacement d'un bloc de l'éditeur (`moved`) reste géré par TipTap.
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false
        const files = Array.from(event.dataTransfer?.files ?? [])
        if (files.length === 0) return false
        // Sans cela, le navigateur ouvrirait le fichier à la place de la page.
        event.preventDefault()
        const target = view.posAtCoords({ left: event.clientX, top: event.clientY })
        void insertFilesRef.current(files, target?.pos)
        return true
      },
    },
    onCreate: ({ editor: created }) => {
      lastEmittedRef.current = fingerprint(created)
      // Un contenu qui commence par une image s'ouvre avec cette image « sélectionnée » par défaut :
      // on replace le curseur dans le texte, pour ne pas afficher ses réglages sans action de l'utilisateur.
      const { state } = created
      if (state.selection instanceof NodeSelection) {
        const end = state.doc.resolve(state.doc.content.size)
        created.view.dispatch(
          state.tr.setSelection(TextSelection.near(end, -1)).setMeta('addToHistory', false),
        )
      }
    },
    onUpdate: ({ editor: current }) => {
      const next = fingerprint(current)
      // « update » d'initialisation : TipTap l'émet avant « create ». Simple mise en référence.
      if (lastEmittedRef.current === null) {
        lastEmittedRef.current = next
        return
      }
      if (next === lastEmittedRef.current) return
      lastEmittedRef.current = next
      onChangeRef.current(current.isEmpty ? null : current.getJSON())
    },
  })

  useEffect(() => {
    if (!isOpen) {
      if (wasOpenRef.current) triggerRef.current?.focus()
      wasOpenRef.current = false
      return
    }
    wasOpenRef.current = true
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    editor?.commands.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closePanel()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!dialogRef.current?.contains(document.activeElement)) {
        event.preventDefault()
        first.focus()
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, editor, closePanel])

  useEffect(() => {
    editorRef.current = editor
  }, [editor])

  useEffect(() => {
    editor?.setEditable(!disabled)
  }, [editor, disabled])

  const isEmpty = useEditorState({
    editor,
    selector: ({ editor: current }) => current?.isEmpty ?? true,
  })

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        disabled={disabled}
        onClick={() => setIsOpen(true)}
        className="group flex w-full items-center justify-between gap-4 rounded-xl border border-line bg-surface px-4 py-4 text-left transition-colors hover:border-gold/50 disabled:opacity-50"
      >
        <span className="min-w-0">
          <span className="block font-medium text-ink">Espace de rédaction</span>
          <span className="mt-1 block text-sm text-muted">
            Ouvrir l’éditeur pour rédiger et mettre en forme votre contenu.
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-line bg-raised px-3 py-2 text-sm text-ink transition-colors group-hover:border-gold/50 group-hover:text-gold">
          <PenLine size={15} aria-hidden="true" />
          Rédiger
        </span>
      </button>

      {editor &&
        createPortal(
          <div
            hidden={!isOpen}
            aria-hidden={!isOpen}
            className="fixed inset-0 z-[100] bg-canvas/95 backdrop-blur-sm"
          >
            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={dialogTitleId}
              className="nodus-editor-panel flex h-[100dvh] w-full flex-col overflow-hidden bg-surface sm:p-3"
            >
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:rounded-t-xl sm:border sm:bg-surface">
                <div className="min-w-0">
                  <p className="text-xs text-muted">Espace de rédaction</p>
                  <h2 id={dialogTitleId} className="truncate font-display text-lg text-ink">
                    {panelTitle || 'Rédaction'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={closePanel}
                  className="grid size-10 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-ink"
                  aria-label="Fermer l’espace de rédaction"
                  title="Fermer (Échap)"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div className="shrink-0 border-x border-line bg-surface">
                <EditorToolbar
                  editor={editor}
                  disabled={disabled}
                  onPickImages={(files) => void images.insertFiles(files)}
                />
                <ImageOptionsBar
                  editor={editor}
                  disabled={disabled}
                  coverImageId={coverImageId}
                  onUseAsCover={onUseAsCover}
                />
                {images.isBusy && (
                  <p
                    role="status"
                    className="flex items-center gap-2 border-b border-line px-4 py-2 text-xs text-muted"
                  >
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                    Import de l’image en cours…
                  </p>
                )}
                {images.error && (
                  <p
                    role="alert"
                    className="flex items-start gap-3 border-b border-tone-rose/40 bg-tone-rose/10 px-4 py-2.5 text-sm text-ink"
                  >
                    <span className="flex-1">{images.error}</span>
                    <button
                      type="button"
                      onClick={images.clearError}
                      aria-label="Fermer le message"
                      className="grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-raised hover:text-ink"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </p>
                )}
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-x border-b border-line px-2 py-4 sm:rounded-b-xl sm:px-8 sm:py-8">
                <div className="relative mx-auto min-h-full max-w-4xl rounded-xl bg-surface">
                  {isEmpty && (
                    <p
                      aria-hidden="true"
                      className="pointer-events-none absolute left-4 top-3 text-faint"
                    >
                      {placeholder}
                    </p>
                  )}
                  <EditorContent editor={editor} />
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
