export interface Asset {
  id: string
  ledgerId: string
  name: string
  category1: string
  category2: string
  balance: number
  currency: string
  memo?: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
  createdBy: string
}

export type AssetLogType = 'created' | 'updated' | 'deactivated' | 'reactivated' | 'balance_changed'

export interface AssetLog {
  id: string
  assetId: string
  ledgerId: string
  type: AssetLogType
  previousBalance?: number
  newBalance?: number
  description: string
  createdAt: Date
  createdBy: string
}

// 새 자산 입력값 (통화를 생략하면 KRW로 저장)
export type NewAsset = Omit<Asset, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'currency'> & {
  currency?: string
}
