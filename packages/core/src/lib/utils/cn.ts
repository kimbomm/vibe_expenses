import { type ClassValue, clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// 토큰의 글자 크기(theme.css의 --text-*)를 글자 색과 구분하게 알려 준다.
// 모르면 `text-caption`을 색 클래스로 보고 `text-muted-foreground`와 함께 쓸 때 크기가 사라진다
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: ['amount-xl', 'title-lg', 'title', 'body-m', 'body-d', 'label', 'caption'],
        },
      ],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
