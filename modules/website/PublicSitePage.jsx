// Public school website: /site/<school code>/<page>. No login. ?preview=<token> shows a draft (signed link from the builder).
import { useEffect, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { API_BASE } from '../../api/client'
import SiteRenderer, { mediaSrc } from './SiteRenderer'

const get = async (path) => { const r = await fetch(API_BASE + path); const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.message || 'Not found'); e.status = r.status; throw e } return j.data }
function setMeta(name, content, prop) {
  const sel = prop ? `meta[property="${name}"]` : `meta[name="${name}"]`
  let m = document.head.querySelector(sel)
  if (!m) { m = document.createElement('meta'); m.setAttribute(prop ? 'property' : 'name', name); document.head.appendChild(m) }
  m.setAttribute('content', content || '')
}

export default function PublicSitePage() {
  const { code, slug = '' } = useParams()
  const { search } = useLocation()
  const preview = new URLSearchParams(search).get('preview') || ''
  const q = preview ? `?preview=${encodeURIComponent(preview)}` : ''
  const [site, setSite] = useState(null), [page, setPage] = useState(null), [err, setErr] = useState(null)
  useEffect(() => { setErr(null); get(`/public/site/${code}${q}`).then(setSite).catch(setErr) }, [code, q])
  useEffect(() => {
    if (!site || site.offline) return
    setPage(null); setErr(null)
    get(`/public/site/${code}/page${slug ? `/${slug}` : ''}${q}`).then(p => { setPage(p); window.scrollTo(0, 0) }).catch(setErr)
  }, [site, code, slug, q])
  useEffect(() => {
    if (!site || site.offline) return
    const title = page ? (page.seo?.title || (page.isHome ? site.seo?.title || site.schoolName : `${page.title} | ${site.schoolName}`)) : site.schoolName
    document.title = title
    setMeta('description', page?.seo?.description || site.seo?.description || '')
    setMeta('og:title', title, true); setMeta('og:description', page?.seo?.description || site.seo?.description || '', true)
    setMeta('og:image', mediaSrc(page?.seo?.image || site.seo?.image || site.theme?.logoUrl), true)
    if (site.seo?.keywords) setMeta('keywords', site.seo.keywords)
    if (preview) setMeta('robots', 'noindex')
    const fav = mediaSrc(site.theme?.faviconUrl || site.theme?.logoUrl)
    if (fav) { let l = document.head.querySelector('link[rel="icon"]'); if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l) } l.href = fav }
    if (site.seo?.gaId && !preview && !document.getElementById('ws-ga')) {
      const s = document.createElement('script'); s.id = 'ws-ga'; s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${site.seo.gaId}`; document.head.appendChild(s)
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments) }; window.gtag('js', new Date()); window.gtag('config', site.seo.gaId)
    }
  }, [site, page, preview])

  if (err) return <div className="ws-state"><div><h1>{err.status === 404 ? 'Page not found' : 'Website unavailable'}</h1><p>{err.message}</p>{site && !site.offline && <a href={`/site/${code}`}>Go to the home page</a>}</div></div>
  if (!site) return <div className="ws-state"><div className="ws-spinner" /></div>
  if (site.offline) return <div className="ws-state"><div>{mediaSrc(site.logoUrl) && <img src={mediaSrc(site.logoUrl)} alt="" style={{ height: 80, margin: '0 auto 16px' }} />}<h1>{site.schoolName}</h1><p>Our new website is coming soon.</p></div></div>
  return <>
    {(site.preview || page?.draft) && <div className="ws-preview-bar">Preview of unpublished changes – visitors do not see this yet.</div>}
    <SiteRenderer site={site} page={page || { sections: [], layout: 'FULL' }} code={site.code || code} />
  </>
}
