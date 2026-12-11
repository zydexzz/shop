import { useEffect } from 'react'

const SITE_NAME = 'Импульс'

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} — ${SITE_NAME}` : `${SITE_NAME} — магазин электроники`
  }, [title])
}
