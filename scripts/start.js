#!/usr/bin/env node
/**
 * Cadence startup script
 * Installs backend deps if needed, then starts the app.
 */
const { spawn, execSync } = require('child_process')
const path = require('path')
const fs = require('fs')

const ROOT = path.join(__dirname, '..')
const BACKEND = path.join(ROOT, 'backend')

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: 'inherit', ...opts })
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))))
    p.on('error', reject)
  })
}

async function ensureBackendDeps() {
  const marker = path.join(BACKEND, '.deps_installed')
  const req = path.join(BACKEND, 'requirements.txt')
  if (fs.existsSync(marker)) return
  console.log('📦 Installing Python backend dependencies...')
  await run('pip3', ['install', '-r', req], { cwd: BACKEND })
  fs.writeFileSync(marker, new Date().toISOString())
  console.log('✅ Backend dependencies installed')
}

async function main() {
  try {
    await ensureBackendDeps()
  } catch (e) {
    console.warn('⚠️  Could not install backend deps:', e.message)
  }

  console.log('🚀 Starting Cadence...')
  await run('npm', ['run', 'dev'], { cwd: ROOT })
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
