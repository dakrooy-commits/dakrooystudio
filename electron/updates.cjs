/** Procura uma versão nova nas releases públicas do GitHub. Não envia nenhum dado do usuário. */
const pkg = require('../package.json')

const repo = pkg.updates && pkg.updates.repo
const URL_ = process.env.ESTUDIO_UPDATES_URL || (repo && !repo.startsWith('DONO/') ? `https://api.github.com/repos/${repo}/releases/latest` : '')

const parts = (v) => String(v).replace(/^v/i, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0)
function newer(a, b) {
  const x = parts(a), y = parts(b)
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}
async function check() {
  const current = pkg.version
  if (!URL_) return { current, configured: false }
  try {
    const r = await fetch(URL_, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'estudio-do-canal' } })
    if (r.status === 404) return { current, configured: true, latest: null }
    if (!r.ok) return { current, configured: true, error: `O GitHub respondeu com erro ${r.status}.` }
    const j = await r.json()
    const asset = (j.assets || []).find((a) => /\.(exe|zip)$/i.test(a.name))
    const latest = String(j.tag_name || '').replace(/^v/i, '')
    return {
      current, configured: true, latest,
      available: newer(latest, current),
      notes: String(j.body || '').slice(0, 3000),
      page: /^https:\/\/github\.com\//.test(j.html_url || '') ? j.html_url : undefined,
      download: asset && /^https:\/\/github\.com\//.test(asset.browser_download_url) ? asset.browser_download_url : undefined,
      date: j.published_at,
    }
  } catch {
    return { current, configured: true, error: 'Sem conexão com o GitHub agora.' }
  }
}
module.exports = { check, newer }
