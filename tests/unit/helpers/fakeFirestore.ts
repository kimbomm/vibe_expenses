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
  commits: 0,
  /** 다음 batch.commit()을 이 오류로 실패시킨다 (아무 쓰기도 반영되지 않음) */
  failNextCommit: null as Error | null,
  /** 다음 setDoc()을 이 오류로 실패시킨다 (아무 쓰기도 반영되지 않음) */
  failNextSetDoc: null as Error | null,
  reset() {
    this.docs.clear()
    this.reads = 0
    this.writes = 0
    this.nextId = 1
    this.commits = 0
    this.failNextCommit = null
    this.failNextSetDoc = null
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
    const id = segments[0] ?? `auto${fakeDb.nextId++}`
    return { type: 'doc', path: `${arg.path}/${id}`, id }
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

const DELETE_FIELD = { __deleteField: true }

export function deleteField() {
  return DELETE_FIELD
}

/**
 * setDoc: merge면 최상위 필드만 합친다. deleteField()는 그 필드를 지운다.
 * mergeFields면 지정한 최상위 필드만 값 전체를 교체한다(나머지 필드는 그대로)
 */
export async function setDoc(
  ref: any,
  data: Record<string, any>,
  options?: { merge?: boolean; mergeFields?: string[] }
) {
  if (fakeDb.failNextSetDoc) {
    const err = fakeDb.failNextSetDoc
    fakeDb.failNextSetDoc = null
    throw err
  }
  fakeDb.writes++
  const partial = options?.merge || options?.mergeFields
  const base = partial ? { ...(fakeDb.docs.get(ref.path) ?? {}) } : {}
  for (const [k, v] of Object.entries(resolveData(data))) {
    if (options?.mergeFields && !options.mergeFields.includes(k)) continue
    if (v === DELETE_FIELD) delete base[k]
    else base[k] = v
  }
  fakeDb.docs.set(ref.path, base)
}

/** writeBatch: 모아 둔 쓰기를 commit 때 한꺼번에 반영한다(원자성 흉내) */
export function writeBatch() {
  const ops: Array<() => void> = []
  const batch = {
    set(ref: any, data: Record<string, any>) {
      ops.push(() => fakeDb.docs.set(ref.path, resolveData(data)))
      return batch
    },
    update(ref: any, data: Record<string, any>) {
      ops.push(() => {
        const cur = fakeDb.docs.get(ref.path)
        if (!cur) throw new Error(`No document to update: ${ref.path}`)
        fakeDb.docs.set(ref.path, { ...cur, ...resolveData(data) })
      })
      return batch
    },
    delete(ref: any) {
      ops.push(() => fakeDb.docs.delete(ref.path))
      return batch
    },
    async commit() {
      if (fakeDb.failNextCommit) {
        const err = fakeDb.failNextCommit
        fakeDb.failNextCommit = null
        throw err
      }
      const snapshot = new Map(fakeDb.docs)
      try {
        ops.forEach((op) => op())
      } catch (e) {
        fakeDb.docs = snapshot
        throw e
      }
      fakeDb.commits++
      fakeDb.writes += ops.length
    },
  }
  return batch
}

export const fakeFirestoreModule = {
  writeBatch,
  setDoc,
  deleteField,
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
