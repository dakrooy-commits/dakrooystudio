/**
 * Escreve release/versao.json ao lado do .exe novo. É por ele que o programa instalado
 * percebe a versão nova sozinho (electron/updates.cjs), sem precisar publicar no GitHub.
 * Uso: node scripts/versao-pasta.mjs   (depois de gerar release/OrchidStudio-VERSÃO.exe)
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const v = pkg.version
const name = (pkg.build?.portable?.artifactName || 'OrchidStudio-${version}.exe').replace('${version}', v)
const file = path.join('release', name)
if (!fs.existsSync(file)) { console.error(`Não achei ${file}. Gere o programa antes.`); process.exit(1) }

const sha = crypto.createHash('sha256')
await new Promise((ok, no) => fs.createReadStream(file).on('data', (c) => sha.update(c)).on('end', ok).on('error', no))

// Novidades: a primeira seção do NOVIDADES.md (a da versão atual).
let novidades = ''
try {
  const md = fs.readFileSync('NOVIDADES.md', 'utf8')
  const parts = md.split(/^# /m).filter(Boolean)
  // Texto simples para o painel do programa: sem # e **, itens com •.
  novidades = (parts[0] || '').split('\n').slice(1).join('\n').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^- /gm, '• ').trim()
} catch {}

const out = { versao: v, arquivo: name, tamanho: fs.statSync(file).size, sha256: sha.digest('hex'), novidades, data: new Date().toISOString().slice(0, 10) }
fs.writeFileSync(path.join('release', 'versao.json'), JSON.stringify(out, null, 2) + '\n')
console.log(`release/versao.json: ${v}, ${out.tamanho} bytes, ${out.sha256.slice(0, 12)}…`)
