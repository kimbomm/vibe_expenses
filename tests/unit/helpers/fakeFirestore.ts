/**
 * firebase/firestore 의 메모리 기반 가짜 구현 (API 레이어 단위 테스트용)
 * 경로 문자열 -> 문서 데이터 맵을 유지하고, 읽기/쓰기 호출 수를 센다.
 */
export const SERVER_TIMESTAMP = { __serverTimestamp: true }

export const fakeDb = {
  docs: new Map<string, Record<string, any>>(),
  reads: 0,
  writes: 0,
  nextId: 1,
  reset() {
    this.docs.clear()
    this.reads = 0
    this.writes = 0
    this.nextId = 1
  },
  /** 테스트 데이터 직접 심기 */
  seed(path: string, data: Record<string, any>) {
    this.docs.set(path, { ...data })
  },
  get(path: string) {
    return this.docs.get(path)
  },
  /** 컬렉션 경로 바로 아래 문서 경로 목록 */
  list(collectionPath: string) {
    return [...this.docs.keys()].filter(
      (p) => p.startsWith(`${collectionPath}/`) && !p.slice(collectionPath.length + 1).includes('/')
    )
  },
}

const join = (segments: string[]) => segments.join('/')

export function collection(_db: unknown, ...segments: string[]) {
  return { type: 'collection', path: join(segments) }
}

export function doc(arg: any, ...segments: string[]) {
  if (arg?.type === 'collection') {
    return { type: 'doc', path: `${arg.path}/${segments[0] ?? `auto${fakeDb.nextId++}`}` }
  }
  return { type: 'doc', path: join(segments) }
}

export function query(ref: any, ...constraints: any[]) {
  return { ...ref, constraints }
}

export function orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
  return { type: 'orderBy', field, dir }
}

export function serverTimestamp() {
  return SERVER_TIMESTAMP
}

function resolveValue(v: any) {
  return v === SERVER_TIMESTAMP ? new Date('2026-01-01T00:00:00Z') : v
}

function resolveData(data: Record<string, any>) {
  return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, resolveValue(v)]))
}

export async function addDoc(colRef: any, data: Record<string, any>) {
  fakeDb.writes++
  const id = `auto${fakeDb.nextId++}`
  const path = `${colRef.path}/${id}`
  fakeDb.docs.set(path, resolveData(data))
  return { id, path }
}

export async function getDoc(ref: any) {
  fakeDb.reads++
  const data = fakeDb.docs.get(ref.path)
  return {
    id: ref.path.split('/').pop(),
    exists: () => data !== undefined,
    data: () => (data ? { ...data } : undefined),
  }
}

export async function getDocs(ref: any) {
  const paths = fakeDb.list(ref.path)
  fakeDb.reads += Math.max(paths.length, 1)
  let rows = paths.map((p) => ({
    id: p.split('/').pop()!,
    data: () => ({ ...fakeDb.docs.get(p)! }),
  }))
  const ob = (ref.constraints ?? []).find((c: any) => c.type === 'orderBy')
  if (ob) {
    const val = (r: any) => {
      const v = r.data()[ob.field]
      return v instanceof Date ? v.getTime() : v
    }
    rows = rows.sort((a, b) => (ob.dir === 'desc' ? val(b) - val(a) : val(a) - val(b)))
  }
  return {
    docs: rows,
    size: rows.length,
    forEach: (cb: (d: any) => void) => rows.forEach(cb),
  }
}

export async function updateDoc(ref: any, data: Record<string, any>) {
  fakeDb.writes++
  const cur = fakeDb.docs.get(ref.path)
  if (!cur) throw new Error(`No document to update: ${ref.path}`)
  fakeDb.docs.set(ref.path, { ...cur, ...resolveData(data) })
}

export async function deleteDoc(ref: any) {
  fakeDb.writes++
  fakeDb.docs.delete(ref.path)
}

export const fakeFirestoreModule = {
  collection,
  doc,
  query,
  orderBy,
  serverTimestamp,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
}
