import { describe, expect, it } from 'vitest'
import { cn } from '@vibe/core/lib/utils/cn'

describe('cn: 토큰 글자 크기', () => {
  it('글자 크기 토큰과 글자 색을 함께 써도 둘 다 남는다', () => {
    expect(cn('text-caption text-muted-foreground')).toBe('text-caption text-muted-foreground')
    expect(cn('text-body-d font-medium', 'text-income')).toBe('text-body-d font-medium text-income')
  })

  it('같은 종류끼리는 뒤의 것이 이긴다', () => {
    expect(cn('text-label', 'text-caption')).toBe('text-caption')
    expect(cn('text-sm', 'text-title')).toBe('text-title')
    expect(cn('text-muted-foreground', 'text-income')).toBe('text-income')
  })
})
