import { EditorContent, useEditor } from '@tiptap/react'
import { useEffect, useRef } from 'react'
import type { CardContent } from '../../types/models'
import { isRichTextEmpty } from '../../utils/richText'
import { EDITOR_EXTENSIONS } from './editorExtensions'

interface RichTextViewerProps {
  content: CardContent
  emptyMessage?: string
}

/** Affichage en lecture seule d'un contenu TipTap, avec le même rendu que l'éditeur. */
export function RichTextViewer({
  content,
  emptyMessage = 'Cette carte n’a pas encore de contenu.',
}: RichTextViewerProps) {
  const serialized = JSON.stringify(content)
  const appliedRef = useRef(serialized)

  const editor = useEditor({
    extensions: EDITOR_EXTENSIONS,
    content,
    editable: false,
    editorProps: { attributes: { class: 'nodus-prose' } },
  })

  // Le contenu peut changer en direct (modification dans un autre onglet).
  useEffect(() => {
    if (!editor || appliedRef.current === serialized) return
    appliedRef.current = serialized
    editor.commands.setContent(content)
    // `content` est couvert par `serialized` : évite de relancer l'effet à chaque nouvelle référence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, serialized])

  if (isRichTextEmpty(content)) {
    return <p className="text-sm italic text-faint">{emptyMessage}</p>
  }
  return <EditorContent editor={editor} />
}