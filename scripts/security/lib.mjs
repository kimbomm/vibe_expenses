/**
 * 보안 점검·이전 스크립트 공통 모듈 (Admin SDK)
 *
 * - 실행 대상 프로젝트를 반드시 명시하게 하고, 서비스 계정 키가 저장소 안에 있으면 거부한다
 * - 암호화 형식은 앱의 packages/core/src/crypto/encryption.ts와 같다
 *   base64( IV 12바이트 + AES-256-GCM 암호문·태그 )
 */

import { execFileSync } from 'node:child_process'
import { existsSync, realpathSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

// ---------------------------------------------------------------------------
// 인자
// ---------------------------------------------------------------------------

/** --key value, --key=value, --flag 형식만 지원 */
export function parseArgs(argv, { flags = [], options = [] }) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i]
    if (!raw.startsWith('--')) throw new Error(`알 수 없는 인자: ${raw}`)
    const [name, inline] = raw.slice(2).split(/=(.*)/s, 2)
    if (flags.includes(name)) {
      out[name] = true
    } else if (options.includes(name)) {
      const value = inline ?? argv[++i]
      if (value === undefined || value.startsWith('--')) throw new Error(`--${name} 값이 없습니다`)
      out[name] = value
    } else {
      throw new Error(`알 수 없는 옵션: --${name}`)
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// 경로 안전 검사
// ---------------------------------------------------------------------------

/** 가장 가까운 존재하는 상위 디렉터리 (실제 경로) */
function nearestExistingDir(path) {
  let dir = resolve(path)
  while (!existsSync(dir)) {
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return realpathSync(dir)
}

/**
 * 키·백업·결과 파일이 저장소(또는 아무 git 작업 트리) 안에 놓이는지 검사.
 * 스크립트를 다른 곳에 복사해 실행해도 막히도록 git 작업 트리 여부도 함께 본다
 */
export function isInsideRepo(path) {
  const abs = resolve(path)
  const dir = nearestExistingDir(existsSync(abs) ? dirname(abs) : abs)
  const root = realpathSync(REPO_ROOT)
  if (dir === root || dir.startsWith(root + sep)) return true
  try {
    execFileSync('git', ['-C', dir, 'rev-parse', '--is-inside-work-tree'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Admin SDK 초기화 (안전장치 포함)
// ---------------------------------------------------------------------------

/**
 * @param {string|undefined} projectId --project 값
 * @param {{ auth?: boolean }} opts
 */
export async function initAdmin(projectId, opts = {}) {
  if (!projectId) {
    throw new Error('--project <프로젝트ID> 를 반드시 지정하세요 (실수로 다른 프로젝트에 붙는 것을 막기 위함)')
  }

  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST
  const isDemo = projectId.startsWith('demo-')

  if (isDemo && !emulatorHost) {
    throw new Error('demo- 프로젝트는 에뮬레이터 전용입니다. FIRESTORE_EMULATOR_HOST를 설정하세요')
  }
  if (emulatorHost && !isDemo) {
    throw new Error(
      'FIRESTORE_EMULATOR_HOST가 설정된 상태에서 운영 프로젝트 ID를 쓸 수 없습니다. ' +
        '에뮬레이터는 demo- 프로젝트로, 운영은 환경변수를 지우고 실행하세요'
    )
  }
  if (opts.auth && emulatorHost && !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('에뮬레이터에서 --with-auth 를 쓰려면 FIREBASE_AUTH_EMULATOR_HOST도 설정하세요')
  }

  if (!emulatorHost) {
    const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
    if (!keyPath) {
      throw new Error('운영 실행에는 GOOGLE_APPLICATION_CREDENTIALS(서비스 계정 키 경로)가 필요합니다')
    }
    if (!existsSync(keyPath)) {
      throw new Error(`서비스 계정 키 파일이 없습니다: ${keyPath}`)
    }
    if (isInsideRepo(keyPath)) {
      throw new Error('서비스 계정 키가 저장소 안에 있습니다. 저장소 밖(예: ~/.config/vibe-admin/)으로 옮기세요')
    }
  }

  const { initializeApp, applicationDefault } = await import('firebase-admin/app')
  const { getFirestore } = await import('firebase-admin/firestore')

  const app = emulatorHost
    ? initializeApp({ projectId })
    : initializeApp({ projectId, credential: applicationDefault() })

  const db = getFirestore(app)
  let auth = null
  if (opts.auth) {
    const { getAuth } = await import('firebase-admin/auth')
    auth = getAuth(app)
  }

  console.error(
    `[대상] 프로젝트=${projectId} ${emulatorHost ? `(에뮬레이터 ${emulatorHost})` : '(운영)'}`
  )
  return { app, db, auth, isEmulator: Boolean(emulatorHost) }
}

// ---------------------------------------------------------------------------
// 암호화 (앱과 같은 형식)
// ---------------------------------------------------------------------------

const BASE64_PATTERN = /^[A-Za-z0-9+/]+=*$/
const IV_LENGTH = 12
const TAG_LENGTH = 16
const { subtle } = globalThis.crypto

/** 앱의 isEncrypted와 같은 판별 (형식만 본다. 실제 복호화 여부는 tryDecrypt로 확인) */
export function looksEncrypted(value) {
  if (typeof value !== 'string' || value.length < 20) return false
  return BASE64_PATTERN.test(value)
}

export async function importLedgerKey(keyBase64) {
  if (typeof keyBase64 !== 'string' || !BASE64_PATTERN.test(keyBase64)) return null
  const raw = Buffer.from(keyBase64, 'base64')
  if (raw.length !== 32) return null
  return subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ])
}

export async function encryptText(plainText, key) {
  if (!plainText) return ''
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_LENGTH))
  const data = new TextEncoder().encode(plainText)
  const encrypted = await subtle.encrypt({ name: 'AES-GCM', iv }, key, data)
  return Buffer.concat([Buffer.from(iv), Buffer.from(encrypted)]).toString('base64')
}

/** 복호화에 성공하면 평문, 실패하면 null (앱과 달리 원문을 돌려주지 않는다) */
export async function tryDecrypt(cipherText, key) {
  if (!looksEncrypted(cipherText)) return null
  const combined = Buffer.from(cipherText, 'base64')
  if (combined.length < IV_LENGTH + TAG_LENGTH) return null
  try {
    const plain = await subtle.decrypt(
      { name: 'AES-GCM', iv: combined.subarray(0, IV_LENGTH) },
      key,
      combined.subarray(IV_LENGTH)
    )
    return new TextDecoder('utf-8', { fatal: true }).decode(plain)
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// 출력
// ---------------------------------------------------------------------------

export function maskEmail(email, show) {
  if (typeof email !== 'string' || !email) return '(없음)'
  if (show) return email
  const [local, domain = ''] = email.split('@')
  return `${local.slice(0, 2)}***@${domain}`
}
