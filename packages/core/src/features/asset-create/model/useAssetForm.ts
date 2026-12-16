import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useCategories } from '../../../hooks/useCategories'
import { formatNumber } from '../../../lib/utils'
import type { Asset } from '../../../types'

const assetSchema = z.object({
  name: z.string().min(1, '자산명을 입력해주세요'),
  category1: z.string().min(1, '카테고리를 선택해주세요'),
  category2: z.string().min(1, '카테고리를 선택해주세요'),
  balance: z.number(),
  memo: z.string().optional(),
})

/**
 * 대분류가 바뀌었을 때만 소분류를 초기화한다.
 * 수정 모드에서 초기값(reset)으로 대분류가 채워지는 경우에는 소분류를 유지해야 한다.
 */
export function shouldResetCategory2(prevCategory1: string, nextCategory1: string): boolean {
  return prevCategory1 !== nextCategory1
}

export type AssetFormData = z.infer<typeof assetSchema>

interface UseAssetFormOptions {
  ledgerId: string
  asset?: Asset
  onSubmit: (
    data: Omit<Asset, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'isActive' | 'currency'>
  ) => void
  onCancel: () => void
}

export function useAssetForm({ ledgerId, asset, onSubmit, onCancel }: UseAssetFormOptions) {
  const { getAssetCategory1List, getAssetCategory2List } = useCategories(ledgerId)

  const form = useForm<AssetFormData>({
    resolver: zodResolver(assetSchema),
    defaultValues: {
      name: asset?.name || '',
      category1: asset?.category1 || '',
      category2: asset?.category2 || '',
      balance: asset?.balance || 0,
      memo: asset?.memo || '',
    },
  })

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = form

  const category1 = watch('category1')
  // 초기값/reset으로 채워진 대분류. 이 값과 같으면 사용자가 바꾼 것이 아니다
  const syncedCategory1Ref = useRef<string>(asset?.category1 || '')
  const [balanceDisplay, setBalanceDisplay] = useState<string>(
    asset?.balance ? formatNumber(Math.abs(asset.balance)) : ''
  )

  const handleBalanceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/[^0-9]/g, '')

    if (rawValue === '') {
      setValue('balance', 0)
      setBalanceDisplay('')
      return
    }

    const numValue = parseInt(rawValue, 10)
    if (!isNaN(numValue) && numValue >= 0) {
      setValue('balance', numValue)
      setBalanceDisplay(formatNumber(numValue))
    }
  }

  useEffect(() => {
    syncedCategory1Ref.current = asset?.category1 || ''
    if (asset) {
      reset({
        name: asset.name,
        category1: asset.category1,
        category2: asset.category2,
        balance: Math.abs(asset.balance),
        memo: asset.memo || '',
      })
      setBalanceDisplay(formatNumber(Math.abs(asset.balance)))
    } else {
      reset({
        name: '',
        category1: '',
        category2: '',
        balance: 0,
        memo: '',
      })
      setBalanceDisplay('')
    }
  }, [asset, reset])

  useEffect(() => {
    if (!shouldResetCategory2(syncedCategory1Ref.current, category1)) return
    syncedCategory1Ref.current = category1
    setValue('category2', '')
  }, [category1, setValue])

  const onFormSubmit = (data: AssetFormData) => {
    onSubmit({
      ledgerId,
      name: data.name,
      category1: data.category1,
      category2: data.category2,
      balance: data.balance,
      memo: data.memo,
    })
    onCancel()
    reset()
  }

  const category1List = getAssetCategory1List()
  const category2List = category1 ? getAssetCategory2List(category1) : []

  return {
    register,
    handleSubmit,
    errors,
    category1,
    category1List,
    category2List,
    balanceDisplay,
    handleBalanceChange,
    onFormSubmit,
    asset,
  }
}
