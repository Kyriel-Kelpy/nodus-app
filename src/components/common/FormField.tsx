import type { ReactNode } from 'react'

interface FormFieldProps {
  label: string
  /** Identifiant du champ. Absent pour un groupe de champs (ex. sélecteur de couleur). */
  htmlFor?: string
  optional?: boolean
  hint?: string
  children: ReactNode
}

export function FormField({ label, htmlFor, optional = false, hint, children }: FormFieldProps) {
  const labelClasses = 'mb-2 flex items-baseline gap-2 text-sm font-medium text-ink'
  const labelContent = (
    <>
      {label}
      {optional && <span className="text-xs font-normal text-faint">facultatif</span>}
    </>
  )

  return (
    <div>
      {htmlFor ? (
        <label htmlFor={htmlFor} className={labelClasses}>
          {labelContent}
        </label>
      ) : (
        <p className={labelClasses}>{labelContent}</p>
      )}
      {children}
      {hint && <p className="mt-2 text-xs leading-relaxed text-faint">{hint}</p>}
    </div>
  )
}