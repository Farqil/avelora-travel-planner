const { randomBytes } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

const templatePath = path.join(__dirname, '..', '.env.example')
const envPath = path.join(__dirname, '..', '.env')
const existed = fs.existsSync(envPath)
let contents = fs.readFileSync(existed ? envPath : templatePath, 'utf8')
let generated = 0

for (const name of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
  const line = new RegExp(`^${name}=(.*)$`, 'm')
  const match = contents.match(line)
  if (!match) throw new Error(`${name} is missing from ${existed ? '.env' : '.env.example'}.`)

  const current = match[1].trim()
  if (!current || current.startsWith('replace-with-')) {
    const secret = randomBytes(32).toString('base64url')
    contents = contents.replace(line, `${name}=${secret}`)
    generated++
  }
}

if (generated > 0) {
  fs.writeFileSync(envPath, contents, { encoding: 'utf8', flag: existed ? 'w' : 'wx', mode: 0o600 })
  console.log(`${existed ? 'Updated' : 'Created'} backend/.env with ${generated} random JWT secret${generated === 1 ? '' : 's'}.`)
} else {
  console.log('backend/.env already has JWT secrets; left it unchanged.')
}
