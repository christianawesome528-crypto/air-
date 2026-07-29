import './styles.css'
import {
  AuthError,
  getUser,
  handleAuthCallback,
  login,
  logout,
  onAuthChange,
  signup,
} from '@netlify/identity'
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  Clipboard,
  CloudUpload,
  File,
  Link2,
  LockKeyhole,
  LogOut,
  Plus,
  Send,
  ShieldCheck,
  UserRound,
  X,
  Zap,
  createIcons,
} from 'lucide'

const app = document.querySelector('#app')
let currentUser = null
let authMode = 'signup'
let selectedFile = null
let uploading = false

const iconSet = { ArrowDownToLine, ArrowRight, Check, Clipboard, CloudUpload, File, Link2, LockKeyhole, LogOut, Plus, Send, ShieldCheck, UserRound, X, Zap }
const icons = () => createIcons({ icons: iconSet, attrs: { 'stroke-width': 1.7 } })
const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' })[character])
const formatBytes = bytes => bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`
const formatDate = value => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))

function toast(message) {
  document.querySelector('.toast')?.remove()
  const element = document.createElement('div')
  element.className = 'toast'
  element.textContent = message
  document.body.append(element)
  setTimeout(() => element.remove(), 3200)
}

function logo() {
  return `<a class="brand" href="/"><span class="brand-mark">A</span>AIR.SHARE</a>`
}

function nav() {
  return `<header class="shell nav">
    ${logo()}
    <div class="nav-actions">
      ${currentUser
        ? `<button class="text-button" data-action="files">My files</button><button class="solid-button" data-action="logout"><i data-lucide="log-out"></i> Sign out</button>`
        : `<button class="text-button" data-auth="login">Sign in</button><button class="solid-button" data-auth="signup">Sign up</button>`}
    </div>
  </header>`
}

function landing() {
  app.innerHTML = `<div class="noise"></div>
    ${nav()}
    <main>
      <section class="shell hero">
        <div>
          <div class="eyebrow mono"><span class="status-dot"></span> Secure edge online · Private links</div>
          <h1>Send files<br>through the <span class="air-word">air<span class="air-dot"><i data-lucide="send"></i></span></span></h1>
        </div>
        <div class="hero-copy">
          <h2>Fast links.<br>Secure sharing.</h2>
          <p>Create an account, upload a file, and get one clean link. Anyone with the link can download—no account, no friction.</p>
          <div class="trust-row">
            <span class="pill mono"><i data-lucide="shield-check"></i> Protected uploads</span>
            <span class="pill mono"><i data-lucide="zap"></i> Fast delivery</span>
          </div>
        </div>
      </section>

      <section class="shell upload-stage" id="upload">
        <div class="upload-card">
          <div class="drop-zone" id="drop-zone">
            <div class="drop-top"><span class="step-label mono">01 / Upload</span><span class="plus-orb"><i data-lucide="plus"></i></span></div>
            <div id="upload-content">
              <h3>${currentUser ? 'Drop a file.<br>Get your link.' : 'Sign up.<br>Then send.'}</h3>
              <p>${currentUser ? `Signed in as ${escapeHtml(currentUser.email)}` : 'An account keeps every upload private and tied to you.'}</p>
              <div class="drop-actions">
                ${currentUser
                  ? `<label class="solid-button acid" for="file-input"><i data-lucide="cloud-upload"></i> Choose file</label><input class="file-input" id="file-input" type="file"><span class="file-note mono">Up to 4.5 MB</span>`
                  : `<button class="solid-button acid" data-auth="signup"><i data-lucide="user-round"></i> Create free account</button><button class="text-button" style="color:white" data-auth="login">Sign in</button>`}
              </div>
            </div>
          </div>
          <aside class="upload-side">
            <div class="metric"><span class="mono">Access</span><strong>LINK</strong></div>
            <div class="metric"><span class="mono">Downloaders</span><strong>NO SIGNUP</strong></div>
            <p class="side-foot">Uploads require an account. Shared links stay simple and open for the people you send them to.</p>
          </aside>
        </div>
      </section>

      <section class="shell section" id="how">
        <div class="section-heading"><span class="section-kicker mono">How it works</span><h2>Three steps.<br>Zero clutter.</h2></div>
        <div class="steps">
          <article class="step"><span class="step-number">01</span><h3>Create your account</h3><p>Your private upload space starts with a simple email signup.</p></article>
          <article class="step"><span class="step-number">02</span><h3>Upload & get a link</h3><p>Choose a file and Air Share generates a unique public download page.</p></article>
          <article class="step"><span class="step-number">03</span><h3>Copy it. Send it.</h3><p>Anyone opening your link can download immediately without signing up.</p></article>
        </div>
      </section>

      <section class="tracker" id="my-files">
        <div class="shell tracker-grid">
          <div class="tracker-copy">
            <span class="mono section-kicker">Your files</span>
            <h2>Every link.<br>One place.</h2>
            <p>Your recent uploads stay attached to your account, ready to copy and share again.</p>
            ${currentUser ? '' : '<button class="outline-button" data-auth="signup">Sign up to unlock My Files <i data-lucide="arrow-right"></i></button>'}
          </div>
          <div class="files-panel">
            <div class="files-panel-head"><span class="mono">My recent links</span><i data-lucide="link-2"></i></div>
            <div class="files-list" id="files-list">${currentUser ? '<div class="skeleton" style="height:74px"></div><div class="skeleton" style="height:74px"></div>' : sampleFiles()}</div>
          </div>
        </div>
      </section>
    </main>
    <footer class="shell footer">${logo()}<span>Private uploads. Public downloads. Built for simple sharing.</span><span class="mono">© 2026 Air Share</span></footer>`

  bindLanding()
  icons()
  if (currentUser) loadFiles()
}

function sampleFiles() {
  return [
    ['Brand-assets.zip', '18 MB · Demo'],
    ['Project-notes.pdf', '2.4 MB · Demo'],
    ['Holiday-photos.zip', '84 MB · Demo'],
  ].map(([name, detail]) => `<div class="file-row"><span class="file-type"><i data-lucide="file"></i></span><div><strong>${name}</strong><small>${detail}</small></div><i data-lucide="clipboard"></i></div>`).join('')
}

function bindLanding() {
  document.querySelectorAll('[data-auth]').forEach(button => button.addEventListener('click', () => openAuth(button.dataset.auth)))
  document.querySelector('[data-action="logout"]')?.addEventListener('click', async () => {
    await logout()
    currentUser = null
    toast('Signed out safely.')
    landing()
  })
  document.querySelector('[data-action="files"]')?.addEventListener('click', () => document.querySelector('#my-files')?.scrollIntoView())

  const input = document.querySelector('#file-input')
  const zone = document.querySelector('#drop-zone')
  input?.addEventListener('change', event => chooseFile(event.target.files?.[0]))
  if (currentUser && zone) {
    ;['dragenter', 'dragover'].forEach(name => zone.addEventListener(name, event => { event.preventDefault(); zone.classList.add('dragging') }))
    ;['dragleave', 'drop'].forEach(name => zone.addEventListener(name, event => { event.preventDefault(); zone.classList.remove('dragging') }))
    zone.addEventListener('drop', event => chooseFile(event.dataTransfer?.files?.[0]))
  }
}

function chooseFile(file) {
  if (!file || uploading) return
  if (file.size > 4_500_000) {
    toast('Choose a file smaller than 4.5 MB.')
    return
  }
  selectedFile = file
  const content = document.querySelector('#upload-content')
  content.innerHTML = `<h3>Ready for<br>takeoff.</h3><div class="selected-file"><span class="file-type"><i data-lucide="file"></i></span><div><strong>${escapeHtml(file.name)}</strong><small>${formatBytes(file.size)}</small></div></div><div class="drop-actions"><button class="solid-button acid" id="upload-button"><i data-lucide="send"></i> Generate link</button><button class="text-button" style="color:white" id="change-file">Choose another</button></div>`
  document.querySelector('#upload-button').addEventListener('click', uploadFile)
  document.querySelector('#change-file').addEventListener('click', () => document.querySelector('#file-input').click())
  icons()
}

async function uploadFile() {
  if (!selectedFile || uploading) return
  uploading = true
  const content = document.querySelector('#upload-content')
  content.innerHTML = `<h3>Sending it<br>through the air.</h3><p>Keeping this tab open while your link is created.</p><div class="progress-wrap"><div class="progress-track"><div class="progress-bar"></div></div></div>`
  try {
    const body = new FormData()
    body.append('file', selectedFile)
    const response = await fetch('/api/upload', { method: 'POST', body })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'Upload failed.')
    content.innerHTML = `<h3>Your link<br>is ready.</h3><p>Anyone with this link can download without an account.</p><div class="share-result"><div class="share-link"><span>${escapeHtml(result.shareUrl)}</span><button class="solid-button acid" id="copy-link"><i data-lucide="clipboard"></i> Copy</button></div></div><div class="drop-actions"><button class="text-button" style="color:white" id="upload-another">Upload another</button></div>`
    document.querySelector('#copy-link').addEventListener('click', async () => {
      await navigator.clipboard.writeText(result.shareUrl)
      toast('Share link copied.')
    })
    document.querySelector('#upload-another').addEventListener('click', () => landing())
    selectedFile = null
    loadFiles()
  } catch (error) {
    content.innerHTML = `<h3>That upload<br>didn’t land.</h3><p>${escapeHtml(error.message)}</p><div class="drop-actions"><button class="solid-button acid" id="retry-upload">Try again</button></div>`
    document.querySelector('#retry-upload').addEventListener('click', uploadFile)
  } finally {
    uploading = false
    icons()
  }
}

async function loadFiles() {
  const list = document.querySelector('#files-list')
  if (!list) return
  try {
    const response = await fetch('/api/files')
    const result = await response.json()
    if (!response.ok) throw new Error(result.error)
    if (!result.files.length) {
      list.innerHTML = `<div class="file-row"><span class="file-type"><i data-lucide="cloud-upload"></i></span><div><strong>No links yet</strong><small>Your first upload appears here.</small></div></div>`
    } else {
      list.innerHTML = result.files.map(file => `<div class="file-row"><span class="file-type"><i data-lucide="file"></i></span><div><strong>${escapeHtml(file.name)}</strong><small>${formatBytes(file.size)} · ${formatDate(file.createdAt)}</small></div><button class="icon-button" style="color:white" data-copy="${location.origin}/s/${file.id}" aria-label="Copy link"><i data-lucide="clipboard"></i></button></div>`).join('')
      list.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => { await navigator.clipboard.writeText(button.dataset.copy); toast('Share link copied.') }))
    }
    icons()
  } catch {
    list.innerHTML = `<div class="file-row"><span class="file-type"><i data-lucide="x"></i></span><div><strong>Couldn’t load files</strong><small>Refresh to try again.</small></div></div>`
    icons()
  }
}

function openAuth(mode = 'signup') {
  authMode = mode
  const backdrop = document.createElement('div')
  backdrop.className = 'modal-backdrop'
  backdrop.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
    <div class="modal-head"><div><h2 id="auth-title">Join Air Share.</h2><p>Upload privately. Share with one simple link.</p></div><button class="icon-button" data-close aria-label="Close"><i data-lucide="x"></i></button></div>
    <div class="tabs"><button class="tab ${authMode === 'signup' ? 'active' : ''}" data-mode="signup">Sign up</button><button class="tab ${authMode === 'login' ? 'active' : ''}" data-mode="login">Sign in</button></div>
    <form class="form-grid" id="auth-form">
      <div class="field" id="name-field" ${authMode === 'login' ? 'hidden' : ''}><label for="name">Your name</label><input id="name" name="name" autocomplete="name" placeholder="Alex Morgan"></div>
      <div class="field"><label for="email">Email</label><input id="email" name="email" autocomplete="email" type="email" required placeholder="you@example.com"></div>
      <div class="field"><label for="password">Password</label><input id="password" name="password" autocomplete="${authMode === 'login' ? 'current-password' : 'new-password'}" type="password" minlength="8" required placeholder="At least 8 characters"></div>
      <div class="form-message" id="auth-message"></div>
      <button class="solid-button full" type="submit">${authMode === 'signup' ? 'Create account' : 'Sign in'} <i data-lucide="arrow-right"></i></button>
    </form>
  </div>`
  document.body.append(backdrop)
  const close = () => backdrop.remove()
  backdrop.addEventListener('click', event => { if (event.target === backdrop) close() })
  backdrop.querySelector('[data-close]').addEventListener('click', close)
  backdrop.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => { close(); openAuth(button.dataset.mode) }))
  backdrop.querySelector('#auth-form').addEventListener('submit', event => submitAuth(event, backdrop))
  backdrop.querySelector('#email').focus()
  icons()
}

async function submitAuth(event, backdrop) {
  event.preventDefault()
  const form = event.currentTarget
  const message = form.querySelector('#auth-message')
  const button = form.querySelector('button[type="submit"]')
  const data = new FormData(form)
  button.disabled = true
  button.textContent = authMode === 'signup' ? 'Creating account…' : 'Signing in…'
  message.textContent = ''
  try {
    if (authMode === 'signup') {
      const user = await signup(data.get('email'), data.get('password'), { full_name: data.get('name') || '' })
      if (!user.emailVerified) {
        message.className = 'form-message success'
        message.textContent = 'Check your email to confirm your account, then come back to sign in.'
        button.textContent = 'Confirmation sent'
        return
      }
      currentUser = user
      toast('Account created. Welcome aboard.')
    } else {
      currentUser = await login(data.get('email'), data.get('password'))
      toast('Signed in. Ready to share.')
    }
    backdrop.remove()
    landing()
    document.querySelector('#upload')?.scrollIntoView({ behavior: 'smooth' })
  } catch (error) {
    message.className = 'form-message'
    message.textContent = error instanceof AuthError ? error.message : 'Something went wrong. Please try again.'
    button.disabled = false
    button.innerHTML = `${authMode === 'signup' ? 'Create account' : 'Sign in'} <i data-lucide="arrow-right"></i>`
    icons()
  }
}

async function downloadPage(id) {
  app.innerHTML = `<div class="noise"></div><div class="download-page">${nav()}<main class="download-main"><section class="download-card"><div class="skeleton" style="width:66px;height:66px;border-radius:50%;margin-bottom:55px"></div><div class="skeleton" style="height:64px;width:80%"></div><div class="skeleton" style="height:18px;width:45%;margin-top:20px"></div></section></main><footer class="shell footer">${logo()}<span>No signup needed to download.</span></footer></div>`
  icons()
  try {
    const response = await fetch(`/api/share/${encodeURIComponent(id)}`)
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'File unavailable.')
    document.querySelector('.download-main').innerHTML = `<section class="download-card"><span class="download-icon"><i data-lucide="arrow-down-to-line"></i></span><span class="mono step-label">A file is waiting for you</span><h1>${escapeHtml(result.file.name)}</h1><div class="download-meta"><span>${formatBytes(result.file.size)}</span><span>Shared ${formatDate(result.file.createdAt)}</span><span>No account required</span></div><a class="solid-button acid" href="${result.downloadUrl}"><i data-lucide="arrow-down-to-line"></i> Download file</a></section>`
  } catch (error) {
    document.querySelector('.download-main').innerHTML = `<div class="download-error"><span class="download-icon" style="margin-inline:auto"><i data-lucide="x"></i></span><h2>This link has gone quiet.</h2><p>${escapeHtml(error.message)}</p><a class="solid-button" href="/">Go to Air Share</a></div>`
  }
  document.querySelectorAll('[data-auth]').forEach(button => button.addEventListener('click', () => openAuth(button.dataset.auth)))
  icons()
}

async function init() {
  try {
    const callback = await handleAuthCallback()
    if (callback?.type === 'confirmation') toast('Email confirmed. You’re signed in.')
  } catch {
    toast('We could not complete that account link.')
  }
  currentUser = await getUser()
  onAuthChange((_event, user) => { currentUser = user })
  const match = location.pathname.match(/^\/s\/([a-f0-9]{18})\/?$/)
  if (match) downloadPage(match[1])
  else landing()
}

init()
