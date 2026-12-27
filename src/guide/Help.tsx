import { createContext, useContext } from 'react'
import { CircleHelp } from 'lucide-react'

export const VisualHelp = createContext({ open: false, show: () => {} })
export const useGuideOpen = () => useContext(VisualHelp).open

export function HelpButton({ label = false }: { label?: boolean }) {
  const help = useContext(VisualHelp)
  return (
    <button
      type="button"
      className="bw-help"
      title="Visual guide (?)"
      aria-label="Visual guide"
      aria-haspopup="dialog"
      aria-keyshortcuts="?"
      onClick={help.show}
    >
      <CircleHelp aria-hidden="true" />
      {label && <span>Guide</span>}
    </button>
  )
}
